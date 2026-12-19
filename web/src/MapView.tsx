import { useEffect, useRef } from 'react'
import { Map, setWorkerUrl } from 'maplibre-gl'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import 'maplibre-gl/dist/maplibre-gl.css'
import { temperatureLayer } from './temperatureLayer.ts'
import { celsiusAt, loadLatestField, type Field } from './weatherData.ts'

setWorkerUrl(workerUrl)

function showTemperature(map: Map, field: Field) {
  console.log(`London: ${celsiusAt(field, 0, 51.5).toFixed(2)} C`)

  const layers = map.getStyle().layers
  const isBorder = (layer: (typeof layers)[number]) =>
    'source-layer' in layer && layer['source-layer'] === 'boundary'
  // Draw the temperature underneath the first border layer
  const firstBorder = layers.find(isBorder)?.id
  map.addLayer(temperatureLayer(field), firstBorder)

  // The base map has no coastline, so outline the water ourselves
  const water = layers.find((layer) => 'source-layer' in layer && layer['source-layer'] === 'water')
  if (water && 'source' in water) {
    map.addLayer(
      {
        id: 'coastline',
        type: 'line',
        source: water.source as string,
        'source-layer': 'water',
        paint: { 'line-color': '#333', 'line-width': 0.6 },
      },
      firstBorder,
    )
  }
}

function MapView() {
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const map = new Map({
      container: containerRef.current!,
      style: 'https://tiles.openfreemap.org/styles/positron',
      center: [0, 30],
      zoom: 1.5,
    })

    // Hide every text and icon layer (country, sea and place names)
    map.on('style.load', () => {
      for (const layer of map.getStyle().layers) {
        if (layer.type === 'symbol') {
          map.setLayoutProperty(layer.id, 'visibility', 'none')
        }
      }
    })

    let removed = false
    const fieldRequest = loadLatestField()

    map.on('style.load', async () => {
      try {
        const field = await fieldRequest
        if (!removed) showTemperature(map, field)
      } catch (error) {
        console.error('Could not show the temperature layer', error)
      }
    })

    return () => {
      removed = true
      map.remove()
    }
  }, [])

  return <div ref={containerRef} className="map" />
}

export default MapView
