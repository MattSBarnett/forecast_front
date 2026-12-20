/** One forecast step, as listed in latest.json */
export interface StepInfo {
  step: number
  validTime: string
  file: string
}

/** The contents of latest.json, written by pipeline/convert.py */
export interface Catalogue {
  variable: string
  units: string
  run: string
  width: number
  height: number
  firstLongitude: number
  firstLatitude: number
  longitudeStep: number
  latitudeStep: number
  scale: number
  offset: number
  steps: StepInfo[]
}

export interface Field {
  info: Catalogue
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

async function fetchField(info: Catalogue, step: StepInfo): Promise<Field> {
  // The run is added so the browser doesn't reuse a file from an older run
  const response = await fetchOk(`${step.file}?run=${encodeURIComponent(info.run)}`)
  const values = new Int16Array(await response.arrayBuffer())

  if (values.length !== info.width * info.height) {
    throw new Error(`Expected ${info.width * info.height} values, got ${values.length}`)
  }
  return { info, values }
}

// Steps already loaded or loading, so each is only downloaded once
const cache = new Map<string, Promise<Field>>()

export function loadField(info: Catalogue, step: StepInfo): Promise<Field> {
  const key = `${info.run} ${step.file}`
  let field = cache.get(key)
  if (!field) {
    field = fetchField(info, step)
    // Forget failures, so they can be tried again
    field.catch(() => cache.delete(key))
    cache.set(key, field)
  }
  return field
}
