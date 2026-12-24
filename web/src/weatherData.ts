import type { CodeTable } from './headers.ts'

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

/** Every value in a GRIB message is reference + a whole number * step */
export interface Packing {
  reference: number
  step: number
}

/** One field: a variable at one level and time. Listed in latest.json */
export interface TimeEntry {
  validTime: string
  run: string
  step: number
  file: string
  /** The GRIB message's headers as plain text */
  header: string
  /** The GRIB message itself, byte for byte. Missing if the data was converted before this was added */
  message?: string
  /** Null if the file's exact values can't be recovered from ours */
  packing: Packing | null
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
  /** Who produced the data, as GRIB names the centre ("ecmf" for ECMWF) */
  centre?: string
  /** Stored integer * scale + offset = the real value, in the units above */
  scale: number
  offset: number
  min: number
  max: number
  levels: Level[]
  /** Set for variables worked out here from others, rather than read from a file */
  derivedFrom?: { u: Variable; v: Variable }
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
  const catalogue: Catalogue = await (await fetchOk('latest.json')).json()
  return { ...catalogue, variables: [...catalogue.variables, ...windSpeeds(catalogue.variables)] }
}

/**
 * Wind speed from each pair of wind components that share levels and times.
 * It is stored like any other variable (scaled 16-bit integers), so the map, legend and readout treat it the same.
 */
function windSpeeds(variables: Variable[]): Variable[] {
  const pairs = [
    { u: '10u', v: '10v', levelType: 'heightAboveGround', name: 'Derived 10 metre wind speed' },
    { u: 'u', v: 'v', levelType: 'isobaricInhPa', name: 'Derived wind speed' },
  ]
  const result: Variable[] = []

  for (const pair of pairs) {
    const u = variables.find((x) => x.shortName === pair.u && x.levelType === pair.levelType)
    const v = variables.find((x) => x.shortName === pair.v && x.levelType === pair.levelType)
    if (!u || !v || u.units !== 'm s**-1' || v.units !== 'm s**-1') continue

    const levels: Level[] = []
    for (const uLevel of u.levels) {
      const vLevel = v.levels.find((l) => l.level === uLevel.level)
      if (!vLevel) continue
      const times = uLevel.times.flatMap((uTime) => {
        const vTime = vLevel.times.find((t) => t.validTime === uTime.validTime)
        if (!vTime) return []
        // The speed can't be more than this, which is all the colour scale needs
        const max = Math.hypot(Math.max(Math.abs(uTime.min), Math.abs(uTime.max)), Math.max(Math.abs(vTime.min), Math.abs(vTime.max)))
        return [{ ...uTime, file: `wind-speed:${uTime.file}`, min: 0, max }]
      })
      if (times.length) levels.push({ level: uLevel.level, times })
    }
    if (!levels.length) continue

    const max = Math.max(...levels.flatMap((l) => l.times.map((t) => t.max)))
    result.push({
      id: `windspeed_${pair.levelType}`,
      shortName: 'windspeed',
      name: pair.name,
      units: 'm s**-1',
      levelType: pair.levelType,
      centre: u.centre,
      // The same convention as the pipeline: the range spread over 60000 steps, centred on zero
      scale: max / 60000,
      offset: max / 2,
      min: 0,
      max,
      levels,
      derivedFrom: { u, v },
    })
  }
  return result
}

/** The headers of one GRIB message, as plain text */
export async function loadHeader(catalogue: Catalogue, file: string): Promise<string> {
  return (await fetchOk(`${file}?v=${encodeURIComponent(catalogue.generated)}`)).text()
}

/** One GRIB message, exactly as it is in the file */
export async function loadMessage(catalogue: Catalogue, file: string): Promise<Uint8Array> {
  const response = await fetchOk(`${file}?v=${encodeURIComponent(catalogue.generated)}`)
  return new Uint8Array(await response.arrayBuffer())
}

/** The code tables that the headers use, by name */
export async function loadTables(catalogue: Catalogue): Promise<Record<string, CodeTable>> {
  return (await fetchOk(`tables.json?v=${encodeURIComponent(catalogue.generated)}`)).json()
}

export function findTime(variable: Variable, level: number, validTime: string): TimeEntry | undefined {
  return variable.levels.find((l) => l.level === level)?.times.find((t) => t.validTime === validTime)
}

/** Works out a wind speed field from the two components for the same time */
async function speedField(catalogue: Catalogue, variable: Variable, level: number, time: TimeEntry): Promise<Field> {
  const { u, v } = variable.derivedFrom!
  const entry = (source: Variable) => findTime(source, level, time.validTime)!
  const [east, north] = await Promise.all([
    loadField(catalogue, u, level, entry(u)),
    loadField(catalogue, v, level, entry(v)),
  ])

  const values = new Int16Array(east.values.length)
  for (let i = 0; i < values.length; i++) {
    const speed = Math.hypot(east.values[i] * u.scale + u.offset, north.values[i] * v.scale + v.offset)
    values[i] = Math.max(-32768, Math.min(32767, Math.round((speed - variable.offset) / variable.scale)))
  }
  return { grid: catalogue.grid, variable, level, values }
}

async function fetchField(
  catalogue: Catalogue,
  variable: Variable,
  level: number,
  time: TimeEntry,
): Promise<Field> {
  if (variable.derivedFrom) return speedField(catalogue, variable, level, time)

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

/** The whole number the GRIB file stores for a value, undoing the rounding from storing it as our own 16-bit integer */
export function packedNumber({ variable, values }: Field, packing: Packing, index: number): number {
  const value = values[index] * variable.scale + variable.offset
  return Math.round((value - packing.reference) / packing.step)
}

/** One value as the GRIB file has it, or as close as we have if its packing isn't known */
export function fileValue(field: Field, packing: Packing | null, index: number): number {
  if (!packing) return field.values[index] * field.variable.scale + field.variable.offset
  return packing.reference + packedNumber(field, packing, index) * packing.step
}

/** Enough decimals to tell neighbouring values apart */
export function decimalsFor(field: Field, packing: Packing | null): number {
  const step = packing?.step ?? field.variable.scale
  return Math.min(10, Math.max(0, Math.ceil(-Math.log10(step)) + 1))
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
