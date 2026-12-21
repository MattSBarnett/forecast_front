import { useEffect, useState } from 'react'
import { loadCatalogue, loadField, type Catalogue, type Field, type TimeEntry } from './weatherData.ts'

/** Loads the catalogue, and the data for whichever time is selected */
export function useForecast() {
  const [catalogue, setCatalogue] = useState<Catalogue | null>(null)
  const [timeIndex, setTimeIndex] = useState(0)
  const [field, setField] = useState<Field | null>(null)

  useEffect(() => {
    loadCatalogue()
      .then(setCatalogue)
      .catch((error) => console.error('Could not load the catalogue', error))
  }, [])

  // For now we always show 2 m temperature, or the first variable if there isn't any
  const variable = catalogue?.variables.find((v) => v.shortName === '2t') ?? catalogue?.variables[0]
  const times: TimeEntry[] | null = variable?.levels[0]?.times ?? null

  useEffect(() => {
    if (!catalogue || !variable || !times) return
    // Set when another time is picked, so a slow download can't overwrite it
    let outOfDate = false

    loadField(catalogue, variable, times[timeIndex])
      .then((loaded) => {
        if (outOfDate) return
        setField(loaded)
        // Fetch the times either side, ready for the next move of the slider
        for (const neighbour of [times[timeIndex - 1], times[timeIndex + 1]]) {
          if (neighbour) loadField(catalogue, variable, neighbour).catch(() => {})
        }
      })
      .catch((error) => console.error('Could not load the field', error))

    return () => {
      outOfDate = true
    }
  }, [catalogue, variable, times, timeIndex])

  return { times, field, timeIndex, setTimeIndex }
}
