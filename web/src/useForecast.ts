import { useEffect, useState } from 'react'
import { loadCatalogue, loadField, type Catalogue, type Field } from './weatherData.ts'

/** Loads the catalogue, keeps track of what is selected, and loads that field */
export function useForecast() {
  const [catalogue, setCatalogue] = useState<Catalogue | null>(null)
  const [variableId, setVariableId] = useState<string | null>(null)
  const [levelChoice, setLevelChoice] = useState<number | null>(null)
  const [validTime, setValidTime] = useState<string | null>(null)
  const [field, setField] = useState<Field | null>(null)

  useEffect(() => {
    loadCatalogue()
      .then(setCatalogue)
      .catch((error) => console.error('Could not load the catalogue', error))
  }, [])

  // Until something is chosen we show 2 m temperature, or else the first variable.
  // A choice that doesn't exist for the new selection (a level the variable lacks, say) falls back too.
  const variable =
    catalogue?.variables.find((v) => v.id === variableId) ??
    catalogue?.variables.find((v) => v.shortName === '2t') ??
    catalogue?.variables[0]
  const level = variable?.levels.find((l) => l.level === levelChoice) ?? variable?.levels[0]
  const times = level?.times
  // The time stays the same when switching variable, as long as the new one has it
  const timeIndex = Math.max(0, times?.findIndex((t) => t.validTime === validTime) ?? 0)

  useEffect(() => {
    if (!catalogue || !variable || !level || !times) return
    // Set when another selection is made, so a slow download can't overwrite it
    let outOfDate = false

    loadField(catalogue, variable, level.level, times[timeIndex])
      .then((loaded) => {
        if (outOfDate) return
        setField(loaded)
        // Fetch the times either side, ready for the next move of the slider
        for (const neighbour of [times[timeIndex - 1], times[timeIndex + 1]]) {
          if (neighbour) loadField(catalogue, variable, level.level, neighbour).catch(() => {})
        }
      })
      .catch((error) => console.error('Could not load the field', error))

    return () => {
      outOfDate = true
    }
  }, [catalogue, variable, level, times, timeIndex])

  return {
    catalogue,
    variable,
    level: level?.level,
    times,
    timeIndex,
    field,
    selectVariable: setVariableId,
    selectLevel: setLevelChoice,
    selectTime: (index: number) => times && setValidTime(times[index].validTime),
  }
}
