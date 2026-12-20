import MapView from './MapView.tsx'
import TimeSlider from './TimeSlider.tsx'
import { useForecast } from './useForecast.ts'

function App() {
  const { catalogue, field, stepIndex, setStepIndex } = useForecast()

  return (
    <>
      <MapView field={field} />
      {catalogue && <TimeSlider steps={catalogue.steps} index={stepIndex} onChange={setStepIndex} />}
    </>
  )
}

export default App
