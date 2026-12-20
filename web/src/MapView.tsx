import { useEffect, useRef, useState } from 'react'
import { Map, setWorkerUrl } from 'maplibre-gl'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import 'maplibre-gl/dist/maplibre-gl.css'
import { mapStyle } from './mapStyle.ts'
import { temperatureLayer, type TemperatureLayer } from './temperatureLayer.ts'
import type { Field } from './weatherData.ts'

// MapLibre does its heavy work in a web worker, which Vite has to bundle for us
setWorkerUrl(workerUrl)

function MapView({ field }: { field: Field | null }) {
  const containerRef = useRef<HTMLDivElement>(null)
  const layerRef = useRef<TemperatureLayer | null>(null)
  const [map, setMap] = useState<Map | null>(null)

  // Create the map once
  useEffect(() => {
    const created = new Map({
      container: containerRef.current!,
      style: mapStyle,
      center: [0, 30],
      zoom: 1.5,
    })
    created.on('style.load', () => setMap(created))

    return () => {
      created.remove()
      layerRef.current = null
      setMap(null)
    }
  }, [])

  // Show the data, and again whenever it changes
  useEffect(() => {
    if (!map || !field) return

    if (layerRef.current) {
      layerRef.current.setField(field)
    } else {
      layerRef.current = temperatureLayer(field)
      // Draw the temperature underneath the coastline, lakes and borders
      map.addLayer(layerRef.current, 'coastline')
    }
  }, [map, field])

  return <div ref={containerRef} className="map" />
}

export default MapView
