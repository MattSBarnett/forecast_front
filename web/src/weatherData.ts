/** The contents of latest.json, written by pipeline/convert.py */
export interface FieldInfo {
  variable: string
  units: string
  run: string
  step: number
  file: string
  width: number
  height: number
  firstLongitude: number
  firstLatitude: number
  longitudeStep: number
  latitudeStep: number
  scale: number
  offset: number
}

export interface Field {
  info: FieldInfo
  /** Stored integers, row by row from north to south */
  values: Int16Array
}

async function fetchOk(path: string) {
  const response = await fetch(`${import.meta.env.BASE_URL}data/${path}`)
  if (!response.ok) throw new Error(`Could not load ${path}: ${response.status}`)
  return response
}

export async function loadLatestField(): Promise<Field> {
  const info: FieldInfo = await (await fetchOk('latest.json')).json()
  const values = new Int16Array(await (await fetchOk(info.file)).arrayBuffer())

  if (values.length !== info.width * info.height) {
    throw new Error(`Expected ${info.width * info.height} values, got ${values.length}`)
  }

  return { info, values }
}

/** Temperature in Celsius at the grid point nearest to a position */
export function celsiusAt({ info, values }: Field, longitude: number, latitude: number) {
  const column = Math.round((longitude - info.firstLongitude) / info.longitudeStep) % info.width
  const row = Math.round((latitude - info.firstLatitude) / info.latitudeStep)
  return values[row * info.width + column] * info.scale + info.offset - 273.15
}
