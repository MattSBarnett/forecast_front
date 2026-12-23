import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react'
import { latitudeLabel, longitudeLabel } from './display.ts'
import { COLUMN, dragCells, ROW, SIDE } from './dragCells.ts'
import type { Selection } from './selection.ts'
import { fileValue, type Field, type Packing } from './weatherData.ts'

/** Extra rows and columns drawn beyond the edges, so scrolling doesn't show gaps */
const SPARE = 5

/** The numbers of the rows or columns in view */
function visible(scroll: number, length: number, size: number, count: number): number[] {
  const first = Math.max(0, Math.floor(scroll / size) - SPARE)
  const last = Math.min(count - 1, Math.ceil((scroll + length) / size) + SPARE)
  return Array.from({ length: Math.max(0, last - first + 1) }, (_, i) => first + i)
}

interface Props {
  field: Field
  packing: Packing | null
  selection: Selection | null
  onSelect: (selection: Selection) => void
}

/** Every value of a field, laid out as rows of latitude and columns of longitude */
function ValuesGrid({ field, packing, selection, onSelect }: Props) {
  const { grid } = field
  const scroller = useRef<HTMLDivElement>(null)
  const [view, setView] = useState({ left: 0, top: 0, width: 0, height: 0 })

  // There can be a million values, so only the ones in view are drawn
  useEffect(() => {
    const element = scroller.current!
    const update = () =>
      setView({
        left: element.scrollLeft,
        top: element.scrollTop,
        width: element.clientWidth,
        height: element.clientHeight,
      })
    const observer = new ResizeObserver(update)
    observer.observe(element)
    element.addEventListener('scroll', update)
    return () => {
      observer.disconnect()
      element.removeEventListener('scroll', update)
    }
  }, [])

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

  // Enough decimals to tell neighbouring values apart
  const step = packing?.step ?? field.variable.scale
  const decimals = Math.min(10, Math.max(0, Math.ceil(-Math.log10(step)) + 1))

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
                fileValue(field, packing, r * grid.width + c).toFixed(decimals),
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
