import { useEffect, useMemo, useState } from 'react'
import { findWind } from './wind.ts'
import type { Wind } from './windLayer.ts'
import { loadField, type Catalogue, type Variable } from './weatherData.ts'

/** Loads the wind to draw for the selected variable, level and time, if it is a wind speed */
export function useWind(
  catalogue: Catalogue | null,
  variable: Variable | undefined,
  level: number | undefined,
  validTime: string | undefined,
) {
  const source = useMemo(
    () => (variable && level !== undefined ? findWind(variable, level) : null),
    [variable, level],
  )
  const [wind, setWind] = useState<Wind | null>(null)

  useEffect(() => {
    if (!catalogue || !source || !validTime) return
    // Set when the selection changes, so a slow download can't overwrite a newer one
    let outOfDate = false

    const entry = (variable: Variable) =>
      variable.levels.find((l) => l.level === source.level)?.times.find((t) => t.validTime === validTime)
    const uTime = entry(source.u)
    const vTime = entry(source.v)
    if (!uTime || !vTime) return

    Promise.all([
      loadField(catalogue, source.u, source.level, uTime),
      loadField(catalogue, source.v, source.level, vTime),
    ])
      .then(([u, v]) => !outOfDate && setWind({ u, v }))
      .catch((error) => console.error('Could not load the wind', error))

    return () => {
      outOfDate = true
    }
  }, [catalogue, source, validTime])

  // Not looking at a wind speed means no arrows
  return source && validTime ? wind : null
}
