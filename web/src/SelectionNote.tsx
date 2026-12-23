import { latitudeLabel, longitudeLabel } from './display.ts'
import { isOnMap, MAP_EDGE, selectionBox, type Selection } from './selection.ts'
import type { Grid } from './weatherData.ts'

interface Props {
  grid: Grid
  selection: Selection | null
  onClear: () => void
}

/** Says what is selected in the values grid, or how to select something */
function SelectionNote({ grid, selection, onClear }: Props) {
  if (!selection) {
    return (
      <p>
        Drag across the numbers to outline them on the map. Or click the map to find its number, or Shift + drag
        there to select an area.
      </p>
    )
  }

  const { firstRow, lastRow, firstColumn, lastColumn } = selection
  const latitude = (row: number) => latitudeLabel(grid.north + row * grid.latStep)
  const longitude = (column: number) => longitudeLabel(grid.west + column * grid.lonStep)

  const single = firstRow === lastRow && firstColumn === lastColumn
  const place = `${latitude(firstRow)}, ${longitude(firstColumn)}`
  const area =
    `${lastColumn - firstColumn + 1} × ${lastRow - firstRow + 1}: ` +
    `${latitude(firstRow)} to ${latitude(lastRow)}, ${longitude(firstColumn)} to ${longitude(lastColumn)}`

  return (
    <p>
      Selected {single ? place : area}{' '}
      <button type="button" onClick={onClear}>
        Clear
      </button>
      {!isOnMap(selectionBox(grid, selection)) && <em> The map stops at {MAP_EDGE}°, so this can't be outlined.</em>}
    </p>
  )
}

export default SelectionNote
