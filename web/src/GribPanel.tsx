import { useEffect, useMemo, useState } from 'react'
import HeaderNote from './HeaderNote.tsx'
import HeaderText from './HeaderText.tsx'
import { parseHeader, type CodeTable } from './headers.ts'
import type { Selection } from './selection.ts'
import SelectionNote from './SelectionNote.tsx'
import ValuesGrid from './ValuesGrid.tsx'
import {
  findTime,
  loadField,
  loadHeader,
  loadTables,
  type Catalogue,
  type Field,
  type TimeEntry,
  type Variable,
} from './weatherData.ts'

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

  const lines = useMemo(() => parseHeader(text), [text])

  const [tables, setTables] = useState<Record<string, CodeTable>>({})
  useEffect(() => {
    loadTables(catalogue)
      .then(setTables)
      .catch((error) => console.error('Could not load the code tables', error))
  }, [catalogue])

  // The item being explained, kept when moving to another message that has it too
  const [chosen, setChosen] = useState<string | null>(null)
  const item = lines.find((line) => line.item?.id === chosen)?.item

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
      {file ? (
        <HeaderText lines={lines} chosen={chosen} onChoose={setChosen} />
      ) : (
        <pre>No GRIB text for this field. Run convert.py again to create it.</pre>
      )}
      {file && item && <HeaderNote item={item} lines={lines} tables={tables} onClose={() => setChosen(null)} />}
      {file && !item && <p className="hint">Click a line to see what it means</p>}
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
