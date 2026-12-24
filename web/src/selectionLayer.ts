import type { Feature } from 'geojson'
import type { GeoJSONSource, Map } from 'maplibre-gl'
import { isOnMap, MAP_EDGE, type Box } from './selection.ts'

const SOURCE = 'selection'
const MIDDLE = 'selection-middle'
const BLOCK = 'selection-block'
const COLOUR = '#e6007e'
/** Anything smaller than this on screen, in pixels, is hard to spot */
const SMALLEST = 12

const NOTHING = { type: 'FeatureCollection' as const, features: [] }

/** Keeps a latitude within the map */
const latitude = (value: number) => Math.min(MAP_EDGE, Math.max(-MAP_EDGE, value))

function outline({ west, east, north, south }: Box): Feature {
  const top = latitude(north)
  const bottom = latitude(south)
  const corners = [[west, top], [east, top], [east, bottom], [west, bottom], [west, top]]
  return { type: 'Feature', geometry: { type: 'Polygon', coordinates: [corners] }, properties: {} }
}

function middle({ west, east, north, south }: Box): Feature {
  const coordinates = [(west + east) / 2, (latitude(north) + latitude(south)) / 2]
  return { type: 'Feature', geometry: { type: 'Point', coordinates }, properties: {} }
}

/** The zoom at which the box gets big enough to spot */
function zoomToSee({ west, east, north, south }: Box): number {
  const degrees = Math.max(east - west, north - south)
  // At zoom 0 the world is 512 pixels wide, and it doubles with each level
  return Math.min(24, Math.max(0, Math.log2((SMALLEST * 360) / (512 * degrees))))
}

/** Moves the map to the box, unless it can already be seen */
function reveal(map: Map, box: Box) {
  // The world repeats, so use the copy nearest to the middle of the view
  const shift = 360 * Math.round((map.getCenter().lng - (box.west + box.east) / 2) / 360)
  const northWest: [number, number] = [box.west + shift, latitude(box.north)]
  const southEast: [number, number] = [box.east + shift, latitude(box.south)]

  const { clientWidth, clientHeight } = map.getContainer()
  const from = map.project(northWest)
  const to = map.project(southEast)
  const inView = from.x >= 0 && from.y >= 0 && to.x <= clientWidth && to.y <= clientHeight
  const bigEnough = Math.max(to.x - from.x, to.y - from.y) >= SMALLEST
  if (inView && bigEnough) return

  map.fitBounds([northWest[0], southEast[1], southEast[0], northWest[1]], {
    // Leaves room for the controls and legend at the top, and the time slider at the bottom
    padding: { top: 130, bottom: 150, left: 40, right: 40 },
    maxZoom: 6,
  })
}

export interface SelectionLayer {
  /** Outlines a box, or nothing. The map moves to it if asked, when it can't be seen */
  setBox: (box: Box | null, show: boolean) => void
  /** Outlines the points stored together with the selected one, or nothing */
  setBlock: (box: Box | null) => void
  remove: () => void
}

/** Adds an outline for the values selected in the GRIB panel, empty until given a box */
export function selectionLayer(map: Map): SelectionLayer {
  map.addSource(SOURCE, { type: 'geojson', data: NOTHING })
  map.addSource(MIDDLE, { type: 'geojson', data: NOTHING })
  map.addSource(BLOCK, { type: 'geojson', data: NOTHING })
  map.addLayer({
    id: 'selection-block-edge',
    type: 'line',
    source: BLOCK,
    paint: { 'line-color': 'white', 'line-width': 4 },
  })
  map.addLayer({
    id: 'selection-block-line',
    type: 'line',
    source: BLOCK,
    paint: { 'line-color': COLOUR, 'line-width': 2, 'line-dasharray': [2, 1.5] },
  })
  // White underneath, so the outline shows on any colour
  map.addLayer({
    id: 'selection-edge',
    type: 'line',
    source: SOURCE,
    layout: { 'line-join': 'round' },
    paint: { 'line-color': 'white', 'line-width': 5 },
  })
  map.addLayer({
    id: 'selection-line',
    type: 'line',
    source: SOURCE,
    layout: { 'line-join': 'round' },
    paint: { 'line-color': COLOUR, 'line-width': 2.5 },
  })

  // Marks the middle of the box when zoomed too far out to see it
  map.addLayer({
    id: 'selection-dot',
    type: 'circle',
    source: MIDDLE,
    paint: {
      'circle-radius': 5,
      'circle-color': COLOUR,
      'circle-stroke-color': 'white',
      'circle-stroke-width': 2,
    },
  })

  return {
    setBox(box, show) {
      const drawn = box && isOnMap(box) ? box : null
      map.getSource<GeoJSONSource>(SOURCE)!.setData(drawn ? outline(drawn) : NOTHING)
      // A big box can be seen at any zoom, so never needs the dot
      const dotUntil = drawn ? zoomToSee(drawn) : 0
      map.getSource<GeoJSONSource>(MIDDLE)!.setData(drawn && dotUntil > 0 ? middle(drawn) : NOTHING)
      if (dotUntil > 0) map.setLayerZoomRange('selection-dot', 0, dotUntil)
      if (drawn && show) reveal(map, drawn)
    },
    setBlock(box) {
      map.getSource<GeoJSONSource>(BLOCK)!.setData(box && isOnMap(box) ? outline(box) : NOTHING)
    },
    remove() {
      map.removeLayer('selection-dot')
      map.removeLayer('selection-line')
      map.removeLayer('selection-edge')
      map.removeLayer('selection-block-line')
      map.removeLayer('selection-block-edge')
      map.removeSource(BLOCK)
      map.removeSource(MIDDLE)
      map.removeSource(SOURCE)
    },
  }
}
