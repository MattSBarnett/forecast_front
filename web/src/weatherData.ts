/** Where the grid sits on the globe, the same for every field */
export interface Grid {
  width: number
  height: number
  /** Longitude and latitude of the first value (the north-west corner) */
  west: number
  north: number
  lonStep: number
  /** Negative, because rows run from north to south */
  latStep: number
}

/** One field: a variable at one level and time. Listed in latest.json */
export interface TimeEntry {
  validTime: string
  run: string
  step: number
  file: string
  min: number
  max: number
}

export interface Level {
  level: number
  times: TimeEntry[]
}

export interface Variable {
  id: string
  shortName: string
  name: string
  units: string
  levelType: string
  /** Stored integer * scale + offset = the real value, in the units above */
  scale: number
  offset: number
  min: number
  max: number
  levels: Level[]
}

/** The contents of latest.json, written by pipeline/convert.py */
export interface Catalogue {
  generated: string
  grid: Grid
  variables: Variable[]
}

export interface Field {
  grid: Grid
  variable: Variable
  level: number
  /** Stored integers, row by row from north to south */
  values: Int16Array
}

async function fetchOk(path: string) {
  const response = await fetch(`${import.meta.env.BASE_URL}data/${path}`)
  if (!response.ok) throw new Error(`Could not load ${path}: ${response.status}`)
  return response
}

export async function loadCatalogue(): Promise<Catalogue> {
  return (await fetchOk('latest.json')).json()
}

async function fetchField(
  catalogue: Catalogue,
  variable: Variable,
  level: number,
  time: TimeEntry,
): Promise<Field> {
  // The catalogue's date is added so the browser doesn't reuse files from an earlier conversion
  const response = await fetchOk(`${time.file}?v=${encodeURIComponent(catalogue.generated)}`)
  const values = new Int16Array(await response.arrayBuffer())

  const { grid } = catalogue
  if (values.length !== grid.width * grid.height) {
    throw new Error(`Expected ${grid.width * grid.height} values, got ${values.length}`)
  }
  return { grid, variable, level, values }
}

// Fields already loaded or loading, so each is only downloaded once
const cache = new Map<string, Promise<Field>>()

export function loadField(
  catalogue: Catalogue,
  variable: Variable,
  level: number,
  time: TimeEntry,
): Promise<Field> {
  const key = `${catalogue.generated} ${time.file}`
  let field = cache.get(key)
  if (!field) {
    field = fetchField(catalogue, variable, level, time)
    // Forget failures, so they can be tried again
    field.catch(() => cache.delete(key))
    cache.set(key, field)
  }
  return field
}
