import { useEffect, useRef, type PointerEvent, type ReactNode } from 'react'
import { latitudeLabel, longitudeLabel } from './display.ts'
import { COLUMN, dragCells, ROW, SIDE } from './dragCells.ts'
import { useView, visible } from './scrolling.ts'
import type { Selection } from './selection.ts'
import { decimalsFor, fileValue, packedNumber, type Field, type Packing } from './weatherData.ts'

interface Props {
  field: Field
  packing: Packing | null
  /** Show the whole numbers the file stores, rather than the values they stand for */
  packed: boolean
  selection: Selection | null
  onSelect: (selection: Selection) => void
}

/** Every value of a field, laid out as rows of latitude and columns of longitude */
function ValuesGrid({ field, packing, packed, selection, onSelect }: Props) {
  const { grid } = field
  const scroller = useRef<HTMLDivElement>(null)
  // There can be a million values, so only the ones in view are drawn
  const view = useView(scroller)

  // Go to values picked on the map, or to whatever is already selected when the panel opens
  const opened = useRef(false)
  useEffect(() => {
    const element = scroller.current!
    if (selection && (selection.from === 'map' || !opened.current)) {
      // In the middle if it fits, otherwise starting at its top left
      const width = (selection.lastColumn - selection.firstColumn + 1) * COLUMN
      const height = (selection.lastRow - selection.firstRow + 1) * ROW
      element.scrollTo({
        left: selection.firstColumn * COLUMN - Math.max(0, (element.clientWidth - SIDE - width) / 2),
        top: selection.firstRow * ROW - Math.max(0, (element.clientHeight - ROW - height) / 2),
      })
    }
    opened.current = true
  }, [selection])

  const rows = visible(view.top, view.height, ROW, grid.height)
  const columns = visible(view.left, view.width, COLUMN, grid.width)

  const decimals = decimalsFor(field, packing)
  const show = (index: number) =>
    packed && packing ? packedNumber(field, packing, index) : fileValue(field, packing, index).toFixed(decimals)

  const isSelected = (row: number, column: number) =>
    selection !== null &&
    row >= selection.firstRow &&
    row <= selection.lastRow &&
    column >= selection.firstColumn &&
    column <= selection.lastColumn

  const press = (event: PointerEvent) => {
    // A press on the element itself is on its scrollbars, and touch is for scrolling
    if (event.target === scroller.current || event.button !== 0 || event.pointerType === 'touch') return
    dragCells(event, scroller.current!, grid, onSelect)
  }

  const cell = (key: number, left: number, content: ReactNode, selected = false) => (
    <span key={key} className={selected ? 'selected' : undefined} style={{ left, width: COLUMN }}>
      {content}
    </span>
  )

  return (
    <div className="values" ref={scroller} onPointerDown={press}>
      <div style={{ width: SIDE + grid.width * COLUMN, height: ROW + grid.height * ROW }}>
        <div className="values-top" style={{ height: ROW }}>
          <div className="values-corner" style={{ width: SIDE, height: ROW }} />
          {columns.map((c) => cell(c, SIDE + c * COLUMN, longitudeLabel(grid.west + c * grid.lonStep)))}
        </div>
        <div className="values-side" style={{ width: SIDE, height: grid.height * ROW }}>
          {rows.map((r) => (
            <span key={r} style={{ top: r * ROW, width: SIDE }}>
              {latitudeLabel(grid.north + r * grid.latStep)}
            </span>
          ))}
        </div>
        {rows.map((r) => (
          <div key={r} className="values-row" style={{ top: ROW + r * ROW, height: ROW }}>
            {columns.map((c) =>
              cell(
                c,
                SIDE + c * COLUMN,
                show(r * grid.width + c),
                isSelected(r, c),
              ),
            )}
          </div>
        ))}
      </div>
    </div>
  )
}

export default ValuesGrid
