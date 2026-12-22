import type { Variable } from './weatherData.ts'

/** The two components of a wind, at one level */
export interface WindSource {
  u: Variable
  v: Variable
  level: number
}

/** The wind to draw arrows for: only when looking at a wind speed, which knows its components */
export function findWind(variable: Variable, level: number): WindSource | null {
  return variable.derivedFrom ? { ...variable.derivedFrom, level } : null
}
