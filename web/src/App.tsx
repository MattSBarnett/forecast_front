import MapView from './MapView.tsx'
import TimeSlider from './TimeSlider.tsx'
import { useForecast } from './useForecast.ts'

function App() {
  const { times, field, timeIndex, setTimeIndex } = useForecast()

  return (
    <>
      <MapView field={field} />
      {times && <TimeSlider times={times} index={timeIndex} onChange={setTimeIndex} />}
    </>
  )
}

export default App
