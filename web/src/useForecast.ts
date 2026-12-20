import { useEffect, useState } from 'react'
import { loadCatalogue, loadField, type Catalogue, type Field } from './weatherData.ts'

/** Loads the list of steps, and the data for whichever step is selected */
export function useForecast() {
  const [catalogue, setCatalogue] = useState<Catalogue | null>(null)
  const [stepIndex, setStepIndex] = useState(0)
  const [field, setField] = useState<Field | null>(null)

  useEffect(() => {
    loadCatalogue()
      .then(setCatalogue)
      .catch((error) => console.error('Could not load the forecast', error))
  }, [])

  useEffect(() => {
    if (!catalogue) return
    // Set when another step is picked, so a slow download can't overwrite it
    let outOfDate = false

    loadField(catalogue, catalogue.steps[stepIndex])
      .then((loaded) => {
        if (outOfDate) return
        setField(loaded)
        // Fetch the steps either side, ready for the next move of the slider
        for (const neighbour of [catalogue.steps[stepIndex - 1], catalogue.steps[stepIndex + 1]]) {
          if (neighbour) loadField(catalogue, neighbour).catch(() => {})
        }
      })
      .catch((error) => console.error('Could not load the step', error))

    return () => {
      outOfDate = true
    }
  }, [catalogue, stepIndex])

  return { catalogue, field, stepIndex, setStepIndex }
}
