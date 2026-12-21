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

/**
 * The value at a position, in the file's units, blended between the four nearest
 * grid points as the map does. Null where the field has no data.
 */
export function sampleField({ grid, variable, values }: Field, longitude: number, latitude: number): number | null {
  const column = (longitude - grid.west) / grid.lonStep
  const row = (latitude - grid.north) / grid.latStep
  if (row < 0 || row > grid.height - 1) return null

  // A grid that goes all the way round the world joins up again at the edges
  const global = grid.width * grid.lonStep >= 360 - 1e-6
  const wrapped = global ? ((column % grid.width) + grid.width) % grid.width : column
  if (wrapped < 0 || (!global && wrapped > grid.width - 1)) return null

  const left = Math.floor(wrapped)
  const right = global ? (left + 1) % grid.width : Math.min(left + 1, grid.width - 1)
  const top = Math.floor(row)
  const bottom = Math.min(top + 1, grid.height - 1)
  const across = wrapped - left
  const down = row - top

  const at = (r: number, c: number) => values[r * grid.width + c]
  const stored =
    (at(top, left) * (1 - across) + at(top, right) * across) * (1 - down) +
    (at(bottom, left) * (1 - across) + at(bottom, right) * across) * down

  return stored * variable.scale + variable.offset
}
