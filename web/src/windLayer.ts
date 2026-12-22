import type { GeoJSONSource, Map } from 'maplibre-gl'
import type { Feature, FeatureCollection } from 'geojson'
import { sampleField, type Field } from './weatherData.ts'

/** The two components of the wind, for the same time */
export interface Wind {
  u: Field
  v: Field
}

const SOURCE = 'wind'
const LAYER = 'wind-arrows'
const ICON = 'wind-arrow'
/** Roughly how far apart the arrows are on screen */
const SPACING_PIXELS = 45

/** An arrow pointing up (north), dark with a white edge so it shows on any colour */
function arrowImage(): ImageData {
  const size = 64
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const context = canvas.getContext('2d')!

  context.beginPath()
  const outline = [[32, 4], [46, 26], [36, 26], [36, 60], [28, 60], [28, 26], [18, 26]]
  outline.forEach(([x, y], i) => (i === 0 ? context.moveTo(x, y) : context.lineTo(x, y)))
  context.closePath()
  context.lineJoin = 'round'
  context.lineWidth = 4
  context.strokeStyle = 'white'
  context.stroke()
  context.fillStyle = '#1a1a1a'
  context.fill()
  return context.getImageData(0, 0, size, size)
}

/** 1, 2 or 5 times a power of ten, at least the given size */
function niceSpacing(degrees: number): number {
  const magnitude = 10 ** Math.floor(Math.log10(degrees))
  return [1, 2, 5, 10].map((n) => n * magnitude).find((s) => s >= degrees)!
}

/** One arrow per grid cell of the view, pointing the way the wind is blowing */
function arrows(map: Map, { u, v }: Wind): FeatureCollection {
  const bounds = map.getBounds()
  const degreesPerPixel = 360 / (512 * 2 ** map.getZoom())
  const spacing = niceSpacing(SPACING_PIXELS * degreesPerPixel)

  // Positions are multiples of the spacing, so the arrows don't shuffle about as you pan
  const width = Math.min(bounds.getEast() - bounds.getWest(), 360)
  const first = Math.ceil((bounds.getWest() + 180) / spacing) * spacing - 180
  const south = Math.max(bounds.getSouth(), -85)
  const north = Math.min(bounds.getNorth(), 85)

  const features: Feature[] = []
  for (let lng = first; lng <= bounds.getWest() + width; lng += spacing) {
    // Past the date line the arrow is drawn again in the next copy of the world
    const wrapped = ((((lng + 180) % 360) + 360) % 360) - 180
    for (let lat = Math.ceil(south / spacing) * spacing; lat <= north; lat += spacing) {
      const east = sampleField(u, wrapped, lat)
      const northward = sampleField(v, wrapped, lat)
      if (east === null || northward === null) continue

      features.push({
        type: 'Feature',
        geometry: { type: 'Point', coordinates: [wrapped, lat] },
        properties: {
          // Degrees clockwise from north, the way the wind is heading
          bearing: (Math.atan2(east, northward) * 180) / Math.PI,
          speed: Math.hypot(east, northward),
        },
      })
    }
  }
  return { type: 'FeatureCollection', features }
}

export interface WindArrows {
  setWind: (wind: Wind | null) => void
  remove: () => void
}

/** Adds a layer of wind arrows to the map, empty until given some wind */
export function windArrows(map: Map): WindArrows {
  let wind: Wind | null = null

  map.addImage(ICON, arrowImage(), { pixelRatio: 2 })
  map.addSource(SOURCE, { type: 'geojson', data: { type: 'FeatureCollection', features: [] } })
  map.addLayer({
    id: LAYER,
    type: 'symbol',
    source: SOURCE,
    layout: {
      'icon-image': ICON,
      'icon-rotate': ['get', 'bearing'],
      'icon-rotation-alignment': 'map',
      'icon-allow-overlap': true,
      'icon-ignore-placement': true,
      // Stronger wind, longer arrow (speeds in m/s)
      'icon-size': ['interpolate', ['linear'], ['get', 'speed'], 0, 0.35, 25, 1.1],
    },
  })

  const refresh = () => {
    const data = wind ? arrows(map, wind) : { type: 'FeatureCollection' as const, features: [] }
    ;(map.getSource(SOURCE) as GeoJSONSource).setData(data)
  }
  // The spacing and which arrows are needed depend on the view
  map.on('moveend', refresh)

  return {
    setWind(next) {
      wind = next
      refresh()
    },
    remove() {
      map.off('moveend', refresh)
      map.removeLayer(LAYER)
      map.removeSource(SOURCE)
      map.removeImage(ICON)
    },
  }
}
