import { useMemo } from 'react'
import Controls from './Controls.tsx'
import { colourScale } from './display.ts'
import MapView from './MapView.tsx'
import TimeSlider from './TimeSlider.tsx'
import { useForecast } from './useForecast.ts'

function App() {
  const forecast = useForecast()
  const { catalogue, variable, level, times, timeIndex, field } = forecast

  // Worked out from the field being shown, so colours always match the data on the map
  const scale = useMemo(() => field && colourScale(field.variable, field.level), [field])

  return (
    <>
      <MapView field={field} scale={scale} />
      {catalogue && variable && level !== undefined && (
        <Controls
          variables={catalogue.variables}
          variable={variable}
          level={level}
          onVariable={forecast.selectVariable}
          onLevel={forecast.selectLevel}
        />
      )}
      {times && <TimeSlider times={times} index={timeIndex} onChange={forecast.selectTime} />}
    </>
  )
}

export default App
