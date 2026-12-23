import type { Variable } from './weatherData.ts'

type Colour = [number, number, number]

export interface ColourStop {
  value: number
  colour: Colour
}

/** How to turn a variable's values into colours, in the units shown to the user */
export interface ColourScale {
  unit: string
  /** Converts a value in the file's units into the units shown */
  convert: (value: number) => number
  stops: ColourStop[]
  /** Subtracted before the values go to the graphics card, to keep them precise */
  centre: number
}

const PALETTES: Record<string, Colour[]> = {
  // Cold to hot
  temperature: [
    [0.19, 0.07, 0.45],
    [0.13, 0.4, 0.8],
    [0.97, 0.97, 0.97],
    [0.96, 0.55, 0.15],
    [0.5, 0, 0.1],
  ],
  // Negative to positive, with the middle pale
  diverging: [
    [0.13, 0.3, 0.7],
    [0.55, 0.75, 0.95],
    [0.97, 0.97, 0.97],
    [0.98, 0.65, 0.45],
    [0.7, 0.1, 0.15],
  ],
  // Low to high
  sequential: [
    [0.27, 0, 0.33],
    [0.23, 0.32, 0.55],
    [0.13, 0.57, 0.55],
    [0.37, 0.79, 0.38],
    [0.99, 0.91, 0.14],
  ],
}

// 2 m temperature always uses the same scale, with white at 0 °C
const TEMPERATURE_2M: ColourStop[] = [
  { value: -40, colour: PALETTES.temperature[0] },
  { value: -20, colour: PALETTES.temperature[1] },
  { value: 0, colour: PALETTES.temperature[2] },
  { value: 20, colour: PALETTES.temperature[3] },
  { value: 45, colour: PALETTES.temperature[4] },
]

// Variables that are positive or negative, such as wind components
const SIGNED = new Set(['u', 'v', '10u', '10v', '100u', '100v'])

function units(fileUnits: string): Pick<ColourScale, 'unit' | 'convert'> {
  switch (fileUnits) {
    case 'K':
      return { unit: '°C', convert: (value) => value - 273.15 }
    case 'Pa':
      return { unit: 'hPa', convert: (value) => value / 100 }
    case 'm s**-1':
      return { unit: 'm/s', convert: (value) => value }
    default:
      return { unit: fileUnits, convert: (value) => value }
  }
}

/** Rounds a range outwards to two significant figures or so (940 to 1056 becomes 940 to 1060) */
function niceRange(low: number, high: number): [number, number] {
  const step = 10 ** (Math.floor(Math.log10(high - low || 1)) - 1)
  return [Math.floor(low / step) * step, Math.ceil(high / step) * step]
}

/** Places the palette's colours evenly across a range */
function spread(palette: Colour[], low: number, high: number): ColourStop[] {
  return palette.map((colour, i) => ({ value: low + ((high - low) * i) / (palette.length - 1), colour }))
}

/** The colour scale for a variable at a level, covering the values it takes over all times */
export function colourScale(variable: Variable, level: number): ColourScale {
  const { unit, convert } = units(variable.units)

  const times = variable.levels.find((l) => l.level === level)?.times ?? []
  const low = convert(times.length ? Math.min(...times.map((t) => t.min)) : variable.min)
  const high = convert(times.length ? Math.max(...times.map((t) => t.max)) : variable.max)

  let stops: ColourStop[]
  if (variable.shortName === '2t') {
    stops = TEMPERATURE_2M
  } else if (SIGNED.has(variable.shortName)) {
    const [, limit] = niceRange(0, Math.max(Math.abs(low), Math.abs(high)))
    stops = spread(PALETTES.diverging, -limit, limit)
  } else {
    const [niceLow, niceHigh] = niceRange(low, high)
    stops = spread(variable.units === 'K' ? PALETTES.temperature : PALETTES.sequential, niceLow, niceHigh)
  }

  return { unit, convert, stops, centre: (stops[0].value + stops[stops.length - 1].value) / 2 }
}

export const latitudeLabel = (value: number) => `${Math.abs(value).toFixed(2)}°${value < 0 ? 'S' : 'N'}`
export const longitudeLabel = (value: number) => `${Math.abs(value).toFixed(2)}°${value < 0 ? 'W' : 'E'}`

export function levelLabel(variable: Variable, level: number): string {
  switch (variable.levelType) {
    case 'isobaricInhPa':
      return `${level} hPa`
    case 'heightAboveGround':
      return `${level} m`
    case 'meanSea':
      return 'Mean sea level'
    default:
      return `${variable.levelType} ${level}`
  }
}
