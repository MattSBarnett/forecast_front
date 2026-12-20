import { useEffect, useRef } from 'react'
import { Map, setWorkerUrl } from 'maplibre-gl'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import 'maplibre-gl/dist/maplibre-gl.css'
import { mapStyle } from './mapStyle.ts'
import { temperatureLayer } from './temperatureLayer.ts'
import { celsiusAt, loadLatestField, type Field } from './weatherData.ts'

// MapLibre does its heavy work in a web worker, which Vite has to bundle for us
setWorkerUrl(workerUrl)

function showTemperature(map: Map, field: Field) {
  console.log(`London: ${celsiusAt(field, 0, 51.5).toFixed(2)} C`)
  // Draw the temperature underneath the coastline, lakes and borders
  map.addLayer(temperatureLayer(field), 'coastline')
}

function MapView() {
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const map = new Map({
      container: containerRef.current!,
      style: mapStyle,
      center: [0, 30],
      zoom: 1.5,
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
