import { useEffect, useRef, useState, type MouseEvent } from 'react'
import type { HeaderItem, HeaderLine } from './headers.ts'
import { useView, visible } from './scrolling.ts'

/** Height of a row in pixels, the same as the line height in the styles */
const ROW = 18

interface Props {
  bytes: Uint8Array
  lines: HeaderLine[]
  /** The chosen item, whose bytes are highlighted */
  item: HeaderItem | null
  onChoose: (id: string) => void
}

/** The byte as text, or a dot if it isn't a character that can be shown */
function character(byte: number): string {
  return byte >= 0x20 && byte < 0x7f ? String.fromCharCode(byte) : '.'
}

/** 16 bytes to a row, the usual layout, or 8 if that's too wide */
function bytesPerRow(scroller: HTMLElement | null, width: number): number {
  const canvas = document.createElement('canvas').getContext('2d')
  if (!scroller || !canvas) return 16
  canvas.font = getComputedStyle(scroller).font
  // The position takes 8 characters, then each byte takes 3 in hex and 1 as text, with a gap between
  return width >= canvas.measureText('0').width * (8 + 16 * 3 + 1 + 16) ? 16 : 8
}

/** Every byte of a message, as two-digit hex numbers and as text */
function BytesView({ bytes, lines, item, onChoose }: Props) {
  const scroller = useRef<HTMLDivElement>(null)
  // There can be hundreds of thousands of bytes, so only the ones in view are drawn
  const view = useView(scroller)
  const [perRow, setPerRow] = useState(16)
  useEffect(() => {
    if (view.width > 0) setPerRow(bytesPerRow(scroller.current, view.width))
  }, [view.width])
  const rowCount = Math.ceil(bytes.length / perRow)
  const rows = visible(view.top, view.height, ROW, rowCount)

  // Go to the chosen item, unless some of it is already in view
  const start = item?.start
  const end = item?.end
  useEffect(() => {
    if (start === undefined || end === undefined) return
    const element = scroller.current!
    const top = Math.floor(start / perRow) * ROW
    const bottom = Math.ceil(end / perRow) * ROW
    if (bottom > element.scrollTop + ROW && top < element.scrollTop + element.clientHeight - ROW) return
    element.scrollTo({ top: top - element.clientHeight / 3 })
  }, [start, end, perRow])

  const choose = (event: MouseEvent) => {
    // Dragging across the bytes is for copying them
    if (window.getSelection()?.isCollapsed === false) return
    const index = Number((event.target as HTMLElement).dataset.byte ?? NaN)
    const found = lines.find((line) => line.item && index >= line.item.start && index < line.item.end)
    if (found?.item) onChoose(found.item.id)
  }

  const cells = (row: number, show: (byte: number) => string) => {
    const first = row * perRow
    return Array.from(bytes.subarray(first, first + perRow), (byte, i) => {
      const index = first + i
      const chosen = item !== null && index >= item.start && index < item.end
      return (
        <span key={i} data-byte={index} className={chosen ? 'chosen' : undefined}>
          {show(byte)}
        </span>
      )
    })
  }

  return (
    <div className="bytes" ref={scroller} onClick={choose} tabIndex={0} role="region" aria-label="Raw bytes">
      <div style={{ height: rowCount * ROW }}>
        {rows.map((row) => (
          <div key={row} className="bytes-row" style={{ top: row * ROW }}>
            <span className="bytes-position">{row * perRow + 1}</span>
            <span className="bytes-hex" style={{ width: `${perRow * 3 + 1}ch` }}>{cells(row, (byte) => byte.toString(16).padStart(2, '0') + ' ')}</span>
            <span>{cells(row, character)}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

export default BytesView
