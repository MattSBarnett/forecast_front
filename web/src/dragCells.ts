import type { Selection } from './selection.ts'

// Sizes in the values grid, in pixels, which the styles need to agree with
export const ROW = 18
export const COLUMN = 72
/** The latitudes down the side */
export const SIDE = 72

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value))

/** How far a position is outside a range, negative if it's before the start */
const outside = (value: number, low: number, high: number) => value - clamp(value, low, high)

/**
 * Follows the mouse from a press on the values grid until it's released, reporting the cells it has
 * been dragged over. Going past an edge scrolls the grid, so more can be selected than is in view.
 */
export function dragCells(
  press: { clientX: number; clientY: number },
  element: HTMLElement,
  size: { width: number; height: number },
  onSelect: (selection: Selection) => void,
) {
  let mouse = press

  /** Where the mouse is within the element */
  const position = () => {
    const { left, top } = element.getBoundingClientRect()
    return { x: mouse.clientX - left - element.clientLeft, y: mouse.clientY - top - element.clientTop }
  }
  /** The cell under the mouse, or the nearest one in view */
  const cell = () => {
    const x = clamp(position().x, SIDE, element.clientWidth - 1)
    const y = clamp(position().y, ROW, element.clientHeight - 1)
    return {
      row: clamp(Math.floor((y - ROW + element.scrollTop) / ROW), 0, size.height - 1),
      column: clamp(Math.floor((x - SIDE + element.scrollLeft) / COLUMN), 0, size.width - 1),
    }
  }

  // The labels along the top and side aren't values
  if (position().x < SIDE || position().y < ROW) return

  const start = cell()
  let last = start
  const report = (finished: boolean) =>
    onSelect({
      firstRow: Math.min(start.row, last.row),
      lastRow: Math.max(start.row, last.row),
      firstColumn: Math.min(start.column, last.column),
      lastColumn: Math.max(start.column, last.column),
      finished,
      from: 'grid',
    })
  const update = () => {
    const now = cell()
    if (now.row === last.row && now.column === last.column) return
    last = now
    report(false)
  }

  // Scroll a little every frame while the mouse is past an edge, faster the further it is
  let frame = 0
  const scroll = () => {
    const { x, y } = position()
    const right = outside(x, SIDE, element.clientWidth)
    const down = outside(y, ROW, element.clientHeight)
    if (right || down) {
      element.scrollBy(clamp(right / 2, -40, 40), clamp(down / 2, -40, 40))
      update()
    }
    frame = requestAnimationFrame(scroll)
  }

  const move = (event: PointerEvent) => {
    mouse = event
    update()
  }
  const finish = () => {
    cancelAnimationFrame(frame)
    window.removeEventListener('pointermove', move)
    window.removeEventListener('pointerup', finish)
    window.removeEventListener('pointercancel', finish)
    report(true)
  }
  window.addEventListener('pointermove', move)
  window.addEventListener('pointerup', finish)
  window.addEventListener('pointercancel', finish)

  report(false)
  frame = requestAnimationFrame(scroll)
}
