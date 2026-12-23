import type { Grid } from './weatherData.ts'

/** A block of values in the grid, by row and column number, including the last ones */
export interface Selection {
  firstRow: number
  lastRow: number
  firstColumn: number
  lastColumn: number
  /** False while the mouse is still being dragged */
  finished: boolean
}

/** An area of the globe in degrees */
export interface Box {
  west: number
  east: number
  north: number
  south: number
}

/** The map stops at this latitude, as the poles are infinitely far away on this kind of map */
export const MAP_EDGE = 85

/** Whether any of a box can be drawn on the map */
export const isOnMap = (box: Box) => box.south < MAP_EDGE && box.north > -MAP_EDGE

/** The area the selected values cover. Each is a point, so it stands for half a step either side */
export function selectionBox(grid: Grid, selection: Selection): Box {
  return {
    west: grid.west + (selection.firstColumn - 0.5) * grid.lonStep,
    east: grid.west + (selection.lastColumn + 0.5) * grid.lonStep,
    north: Math.min(90, grid.north + (selection.firstRow - 0.5) * grid.latStep),
    south: Math.max(-90, grid.north + (selection.lastRow + 0.5) * grid.latStep),
  }
}
