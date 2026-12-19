import { useEffect, useRef } from 'react'
import { Map, setWorkerUrl } from 'maplibre-gl'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import 'maplibre-gl/dist/maplibre-gl.css'

setWorkerUrl(workerUrl)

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

    return () => map.remove()
  }, [])

  return <div ref={containerRef} className="map" />
}

export default MapView
