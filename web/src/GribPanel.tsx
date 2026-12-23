import { useEffect, useState } from 'react'
import type { Selection } from './selection.ts'
import SelectionNote from './SelectionNote.tsx'
import ValuesGrid from './ValuesGrid.tsx'
import { findTime, loadField, loadHeader, type Catalogue, type Field, type TimeEntry, type Variable } from './weatherData.ts'

interface Props {
  catalogue: Catalogue
  variable: Variable
  level: number
  validTime: string
  selection: Selection | null
  onSelect: (selection: Selection | null) => void
}

/** The GRIB message behind what's on the map, as plain text */
function GribPanel({ catalogue, variable, level, validTime, selection, onSelect }: Props) {
  // A derived variable isn't in any file, so show the messages it was worked out from
  const sources = variable.derivedFrom ? [variable.derivedFrom.u, variable.derivedFrom.v] : [variable]
  const [choice, setChoice] = useState(0)
  const source = sources[choice] ?? sources[0]
  const time = findTime(source, level, validTime)
  const file = time?.header

  const [text, setText] = useState('')
  useEffect(() => {
    if (!file) return
    // Set when another message is wanted, so a slow download can't overwrite it
    let outOfDate = false
    loadHeader(catalogue, file)
      .then((loaded) => !outOfDate && setText(loaded))
      .catch((error) => {
        console.error('Could not load the GRIB header', error)
        if (!outOfDate) setText('Could not load this message')
      })
    return () => {
      outOfDate = true
    }
  }, [catalogue, file])

  // Usually the field on the map, which is already loaded
  const [shown, setShown] = useState<{ field: Field; time: TimeEntry } | null>(null)
  useEffect(() => {
    if (!time) return
    let outOfDate = false
    loadField(catalogue, source, level, time)
      .then((field) => !outOfDate && setShown({ field, time }))
      .catch((error) => console.error('Could not load the values', error))
    return () => {
      outOfDate = true
    }
  }, [catalogue, source, level, time])

  return (
    <aside className="grib-panel">
      {sources.length > 1 && (
        <label>
          {variable.name} is worked out from two messages. Showing{' '}
          <select value={sources.indexOf(source)} onChange={(event) => setChoice(Number(event.target.value))}>
            {sources.map((s, i) => (
              <option key={s.id} value={i}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
      )}
      <pre>{file ? text : 'No GRIB text for this field. Run convert.py again to create it.'}</pre>
      {shown && (
        <>
          <p>
            {shown.field.grid.width} × {shown.field.grid.height} values in {shown.field.variable.units}
            {shown.time.packing ? ', as in the file' : ' (approximate: the file is more precise than this)'}
          </p>
          <ValuesGrid
            field={shown.field}
            packing={shown.time.packing}
            selection={selection}
            onSelect={onSelect}
          />
          <SelectionNote grid={shown.field.grid} selection={selection} onClear={() => onSelect(null)} />
        </>
      )}
    </aside>
  )
}

export default GribPanel
