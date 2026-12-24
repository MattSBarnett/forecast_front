import { useEffect, useMemo, useState } from 'react'
import BlockNote from './BlockNote.tsx'
import { blockAtByte, blockOfValue, bytesOfSelection, findBlocks, selectBlock } from './blocks.ts'
import BytesView from './BytesView.tsx'
import HeaderNote from './HeaderNote.tsx'
import HeaderText from './HeaderText.tsx'
import PackingSum from './PackingSum.tsx'
import { parseHeader, type CodeTable } from './headers.ts'
import type { Selection } from './selection.ts'
import SelectionNote from './SelectionNote.tsx'
import ValuesGrid from './ValuesGrid.tsx'
import {
  findTime,
  loadField,
  loadHeader,
  loadMessage,
  loadTables,
  type Catalogue,
  type Field,
  type TimeEntry,
  type Variable,
} from './weatherData.ts'

/** What's shown under the headers: the message's values, the whole numbers they're stored as, or its bytes */
type View = 'values' | 'packed' | 'raw'

const VIEWS: { id: View; label: string }[] = [
  { id: 'values', label: 'Values' },
  { id: 'packed', label: 'Packed numbers' },
  { id: 'raw', label: 'Raw bytes' },
]

interface Props {
  catalogue: Catalogue
  variable: Variable
  level: number
  validTime: string
  selection: Selection | null
  onSelect: (selection: Selection | null) => void
  /** Called with the points compressed together with the selected one, or null */
  onBlock: (block: Selection | null) => void
}

/** The GRIB message behind what's on the map, as plain text */
function GribPanel({ catalogue, variable, level, validTime, selection, onSelect, onBlock }: Props) {
  // A derived variable isn't in any file, so show the messages it was worked out from
  const sources = variable.derivedFrom ? [variable.derivedFrom.u, variable.derivedFrom.v] : [variable]
  const [choice, setChoice] = useState(0)
  const source = sources[choice] ?? sources[0]
  const time = findTime(source, level, validTime)
  const file = time?.header

  const [header, setHeader] = useState({ file: '', text: '' })
  useEffect(() => {
    if (!file) return
    // Set when another message is wanted, so a slow download can't overwrite it
    let outOfDate = false
    loadHeader(catalogue, file)
      .then((loaded) => !outOfDate && setHeader({ file, text: loaded }))
      .catch((error) => {
        console.error('Could not load the GRIB header', error)
        if (!outOfDate) setHeader({ file, text: 'Could not load this message' })
      })
    return () => {
      outOfDate = true
    }
  }, [catalogue, file])

  const lines = useMemo(() => parseHeader(header.text), [header])

  const [tables, setTables] = useState<Record<string, CodeTable>>({})
  useEffect(() => {
    loadTables(catalogue)
      .then(setTables)
      .catch((error) => console.error('Could not load the code tables', error))
  }, [catalogue])

  // The item being explained, kept when moving to another message that has it too
  const [chosen, setChosen] = useState<string | null>(null)
  const item = lines.find((line) => line.item?.id === chosen)?.item ?? null

  const [view, setView] = useState<View>('values')
  const raw = view === 'raw'
  const messageFile = time?.message
  const [message, setMessage] = useState<{ file: string; bytes: Uint8Array } | null>(null)
  useEffect(() => {
    if (!raw || !messageFile) return
    let outOfDate = false
    loadMessage(catalogue, messageFile)
      .then((loaded) => !outOfDate && setMessage({ file: messageFile, bytes: loaded }))
      .catch((error) => console.error('Could not load the raw message', error))
    return () => {
      outOfDate = true
    }
  }, [catalogue, raw, messageFile])

  // Where the values are in the message, once both it and its headers have arrived
  const { grid } = catalogue
  const ready = raw && message !== null && message.file === messageFile && header.file === file
  const blocks = useMemo(() => (ready ? findBlocks(message.bytes, lines) : null), [ready, message, lines])
  const selectedBytes = useMemo(
    () => (blocks && selection ? bytesOfSelection(blocks, grid, selection) : []),
    [blocks, grid, selection],
  )

  // With a single point selected, the map also shows the others in its block
  const block = useMemo(() => {
    if (!blocks || !selection) return null
    const single = selection.firstRow === selection.lastRow && selection.firstColumn === selection.lastColumn
    return single ? blockOfValue(blocks, selection.firstRow * grid.width + selection.firstColumn) : null
  }, [blocks, grid, selection])
  useEffect(() => {
    if (!block || !selection || block.endValue - block.firstValue === 1) return
    onBlock(selectBlock(grid, block, selection.firstRow))
    return () => onBlock(null)
  }, [block, grid, selection, onBlock])

  const selectByte = (byte: number) => {
    const found = blocks && blockAtByte(blocks, byte)
    if (found) onSelect(selectBlock(grid, found))
    return found !== null
  }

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
      <div className="panel-views" role="radiogroup" aria-label="Show under the headers">
        {VIEWS.map(({ id, label }) => (
          <label key={id}>
            <input type="radio" name="panel-view" checked={view === id} onChange={() => setView(id)} /> {label}
          </label>
        ))}
      </div>
      {raw && !messageFile && <p>No raw bytes for this field. Run convert.py again to create them.</p>}
      {raw && messageFile && message && (
        <>
          <p>{message.bytes.length.toLocaleString('en')} bytes, as in the file, in hex and as text</p>
          <BytesView
            bytes={message.bytes}
            lines={lines}
            item={item}
            onChoose={setChosen}
            selected={selectedBytes}
            onSelectByte={selectByte}
          />
          {(ready || !selection) && <BlockNote blocks={blocks} selection={selection} block={block} />}
          {selection && <SelectionNote grid={grid} selection={selection} onClear={() => onSelect(null)} />}
        </>
      )}
      {view === 'packed' && shown && !shown.time.packing && (
        <p>The packed numbers can't be shown for this field: the file is more precise than the converted data.</p>
      )}
      {(view === 'values' || (view === 'packed' && shown?.time.packing)) && shown && (
        <>
          <p>
            {shown.field.grid.width} × {shown.field.grid.height}{' '}
            {view === 'packed' ? 'whole numbers, as packed in the file' : `values in ${shown.field.variable.units}`}
            {view === 'values' &&
              (shown.time.packing ? ', as in the file' : ' (approximate: the file is more precise than this)')}
          </p>
          <ValuesGrid
            field={shown.field}
            packing={shown.time.packing}
            packed={view === 'packed'}
            selection={selection}
            onSelect={onSelect}
          />
          {view === 'packed' && shown.time.packing && (
            <PackingSum field={shown.field} packing={shown.time.packing} selection={selection} />
          )}
          <SelectionNote grid={shown.field.grid} selection={selection} onClear={() => onSelect(null)} />
        </>
      )}
    </aside>
  )
}

export default GribPanel
