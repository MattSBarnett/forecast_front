import { useMemo, useState } from 'react'
import Controls from './Controls.tsx'
import Credit from './Credit.tsx'
import { colourScale } from './display.ts'
import GribPanel from './GribPanel.tsx'
import Legend from './Legend.tsx'
import MapView from './MapView.tsx'
import Readout, { type Position } from './Readout.tsx'
import { selectionAt, selectionBetween, selectionBox, type Selection } from './selection.ts'
import TimeSlider from './TimeSlider.tsx'
import { useForecast } from './useForecast.ts'
import { useWind } from './useWind.ts'

function App() {
  const forecast = useForecast()
  const [mouse, setMouse] = useState<Position | null>(null)
  const [gribOpen, setGribOpen] = useState(false)
  const [selection, setSelection] = useState<Selection | null>(null)
  // The points compressed together with the selected one, while looking at the raw bytes
  const [block, setBlock] = useState<Selection | null>(null)
  const { catalogue, variable, level, times, timeIndex, field } = forecast
  const validTime = times?.[timeIndex].validTime

  const wind = useWind(catalogue, variable, level, validTime)

  // Worked out from the field being shown, so colours always match the data on the map
  const scale = useMemo(() => field && colourScale(field.variable, field.level), [field])

  // Only outlined on the map while the panel it was made in is open
  const box = useMemo(
    () => (catalogue && selection && gribOpen ? selectionBox(catalogue.grid, selection) : null),
    [catalogue, selection, gribOpen],
  )

  const blockBox = useMemo(() => (catalogue && block ? selectionBox(catalogue.grid, block) : null), [catalogue, block])

  const pickOnMap = ({ lng, lat }: Position) => {
    if (catalogue && gribOpen) setSelection(selectionAt(catalogue.grid, lng, lat))
  }

  const boxOnMap = (start: Position, end: Position, finished: boolean) => {
    if (catalogue) setSelection(selectionBetween(catalogue.grid, start, end, finished))
  }

  return (
    <div className="app">
      <main className="map-view">
        <MapView
          field={field}
          scale={scale}
          wind={wind}
          box={box}
          showBox={selection !== null && selection.finished && selection.from === 'grid'}
          blockBox={blockBox}
          onHover={setMouse}
          onClick={pickOnMap}
          onBox={gribOpen ? boxOnMap : null}
        />
        {catalogue && variable && level !== undefined && (
          <Controls
            variables={catalogue.variables}
            variable={variable}
            level={level}
            onVariable={forecast.selectVariable}
            onLevel={forecast.selectLevel}
            gribOpen={gribOpen}
            onGrib={setGribOpen}
            onClear={box && (() => setSelection(null))}
          />
        )}
        {field && scale && <Legend field={field} scale={scale} />}
        {field && scale && mouse && <Readout field={field} scale={scale} position={mouse} />}
        {field && <Credit variable={field.variable} />}
        {times && <TimeSlider times={times} index={timeIndex} onChange={forecast.selectTime} />}
      </main>
      {gribOpen && catalogue && variable && level !== undefined && validTime && (
        <GribPanel
          catalogue={catalogue}
          variable={variable}
          level={level}
          validTime={validTime}
          selection={selection}
          onSelect={setSelection}
          onBlock={setBlock}
        />
      )}
    </div>
  )
}

export default App
