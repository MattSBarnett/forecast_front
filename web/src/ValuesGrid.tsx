import { useEffect, useRef, useState, type ReactNode } from 'react'
import { fileValue, type Field, type Packing } from './weatherData.ts'

// Sizes in pixels, which the styles need to agree with
const ROW = 18
const COLUMN = 72
/** The latitudes down the side */
const SIDE = 72
/** Extra rows and columns drawn beyond the edges, so scrolling doesn't show gaps */
const SPARE = 5

const latitude = (value: number) => `${Math.abs(value).toFixed(2)}°${value < 0 ? 'S' : 'N'}`
const longitude = (value: number) => `${Math.abs(value).toFixed(2)}°${value < 0 ? 'W' : 'E'}`

/** The numbers of the rows or columns in view */
function visible(scroll: number, length: number, size: number, count: number): number[] {
  const first = Math.max(0, Math.floor(scroll / size) - SPARE)
  const last = Math.min(count - 1, Math.ceil((scroll + length) / size) + SPARE)
  return Array.from({ length: Math.max(0, last - first + 1) }, (_, i) => first + i)
}

interface Props {
  field: Field
  packing: Packing | null
}

/** Every value of a field, laid out as rows of latitude and columns of longitude */
function ValuesGrid({ field, packing }: Props) {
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

  const rows = visible(view.top, view.height, ROW, grid.height)
  const columns = visible(view.left, view.width, COLUMN, grid.width)

  // Enough decimals to tell neighbouring values apart
  const step = packing?.step ?? field.variable.scale
  const decimals = Math.min(10, Math.max(0, Math.ceil(-Math.log10(step)) + 1))

  const cell = (key: number, left: number, content: ReactNode) => (
    <span key={key} style={{ left, width: COLUMN }}>
      {content}
    </span>
  )

  return (
    <div className="values" ref={scroller}>
      <div style={{ width: SIDE + grid.width * COLUMN, height: ROW + grid.height * ROW }}>
        <div className="values-top" style={{ height: ROW }}>
          <div className="values-corner" style={{ width: SIDE, height: ROW }} />
          {columns.map((c) => cell(c, SIDE + c * COLUMN, longitude(grid.west + c * grid.lonStep)))}
        </div>
        <div className="values-side" style={{ width: SIDE, height: grid.height * ROW }}>
          {rows.map((r) => (
            <span key={r} style={{ top: r * ROW, width: SIDE }}>
              {latitude(grid.north + r * grid.latStep)}
            </span>
          ))}
        </div>
        {rows.map((r) => (
          <div key={r} className="values-row" style={{ top: ROW + r * ROW, height: ROW }}>
            {columns.map((c) =>
              cell(c, SIDE + c * COLUMN, fileValue(field, packing, r * grid.width + c).toFixed(decimals)),
            )}
          </div>
        ))}
      </div>
    </div>
  )
}

export default ValuesGrid
