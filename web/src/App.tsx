import { useMemo, useState } from 'react'
import Controls from './Controls.tsx'
import { colourScale } from './display.ts'
import Legend from './Legend.tsx'
import MapView from './MapView.tsx'
import Readout, { type Position } from './Readout.tsx'
import TimeSlider from './TimeSlider.tsx'
import { useForecast } from './useForecast.ts'

function App() {
  const forecast = useForecast()
  const [mouse, setMouse] = useState<Position | null>(null)
  const { catalogue, variable, level, times, timeIndex, field } = forecast

  // Worked out from the field being shown, so colours always match the data on the map
  const scale = useMemo(() => field && colourScale(field.variable, field.level), [field])

  return (
    <>
      <MapView field={field} scale={scale} onHover={setMouse} />
      {catalogue && variable && level !== undefined && (
        <Controls
          variables={catalogue.variables}
          variable={variable}
          level={level}
          onVariable={forecast.selectVariable}
          onLevel={forecast.selectLevel}
        />
      )}
      {field && scale && <Legend field={field} scale={scale} />}
      {field && scale && mouse && <Readout field={field} scale={scale} position={mouse} />}
      {times && <TimeSlider times={times} index={timeIndex} onChange={forecast.selectTime} />}
    </>
  )
}

export default App
