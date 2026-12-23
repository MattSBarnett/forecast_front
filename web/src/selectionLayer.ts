import type { Feature } from 'geojson'
import type { GeoJSONSource, Map } from 'maplibre-gl'
import { isOnMap, MAP_EDGE, type Box } from './selection.ts'

const SOURCE = 'selection'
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
  remove: () => void
}

/** Adds an outline for the values selected in the GRIB panel, empty until given a box */
export function selectionLayer(map: Map): SelectionLayer {
  map.addSource(SOURCE, { type: 'geojson', data: NOTHING })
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

  return {
    setBox(box, show) {
      const drawn = box && isOnMap(box) ? box : null
      map.getSource<GeoJSONSource>(SOURCE)!.setData(drawn ? outline(drawn) : NOTHING)
      if (drawn && show) reveal(map, drawn)
    },
    remove() {
      map.removeLayer('selection-line')
      map.removeLayer('selection-edge')
      map.removeSource(SOURCE)
    },
  }
}
