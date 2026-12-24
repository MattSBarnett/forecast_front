import { useEffect, useRef, useState } from 'react'
import { Map, NavigationControl, setWorkerUrl } from 'maplibre-gl'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import 'maplibre-gl/dist/maplibre-gl.css'
import { mapStyle } from './mapStyle.ts'
import type { ColourScale } from './display.ts'
import { dragBox, type OnBox } from './dragBox.ts'
import { fieldLayer, type FieldLayer } from './fieldLayer.ts'
import type { Position } from './Readout.tsx'
import type { Box } from './selection.ts'
import { selectionLayer, type SelectionLayer } from './selectionLayer.ts'
import type { Field } from './weatherData.ts'
import { windArrows, type Wind, type WindArrows } from './windLayer.ts'

// MapLibre does its heavy work in a web worker, which Vite has to bundle for us
setWorkerUrl(workerUrl)

interface Props {
  field: Field | null
  scale: ColourScale | null
  wind: Wind | null
  /** An area to outline */
  box: Box | null
  /** Whether to move the map if the area can't be seen */
  showBox: boolean
  /** An area to outline with a dashed line */
  blockBox: Box | null
  /** Called with where the mouse is, or null when it leaves the map */
  onHover: (position: Position | null) => void
  onClick: (position: Position) => void
  /** Called as a box is drawn with Shift + drag, or null to leave that zooming the map */
  onBox: OnBox | null
}

function MapView({ field, scale, wind, box, showBox, blockBox, onHover, onClick, onBox }: Props) {
  const containerRef = useRef<HTMLDivElement>(null)
  // The latest callbacks, so the map (created once) never calls old ones
  const callbacks = useRef({ onHover, onClick, onBox })
  useEffect(() => {
    callbacks.current = { onHover, onClick, onBox }
  }, [onHover, onClick, onBox])
  const layerRef = useRef<FieldLayer | null>(null)
  const arrowsRef = useRef<WindArrows | null>(null)
  const selectionRef = useRef<SelectionLayer | null>(null)
  const [map, setMap] = useState<Map | null>(null)

  // The wind arrows. Declared before the map's own effect so they're removed before the map is
  useEffect(() => {
    if (!map) return
    const arrows = windArrows(map)
    arrowsRef.current = arrows
    return () => {
      arrows.remove()
      arrowsRef.current = null
    }
  }, [map])

  useEffect(() => {
    arrowsRef.current?.setWind(wind)
  }, [map, wind])

  // The outline of the selected values, added after the arrows so it's drawn on top of them
  useEffect(() => {
    if (!map) return
    const layer = selectionLayer(map)
    selectionRef.current = layer
    return () => {
      layer.remove()
      selectionRef.current = null
    }
  }, [map])

  useEffect(() => {
    selectionRef.current?.setBox(box, showBox)
  }, [map, box, showBox])

  useEffect(() => {
    selectionRef.current?.setBlock(blockBox)
  }, [map, blockBox])

  const canBox = onBox !== null
  useEffect(() => {
    if (map && canBox) return dragBox(map, (...box) => callbacks.current.onBox?.(...box))
  }, [map, canBox])

  // Create the map once
  useEffect(() => {
    const created = new Map({
      container: containerRef.current!,
      style: mapStyle,
      center: [0, 30],
      zoom: 1.5,
    })
    // Zoom in and out buttons, for when there's no scroll wheel (the legend is top-right, so go bottom-right)
    created.addControl(new NavigationControl({ showCompass: false }), 'bottom-right')
    created.on('style.load', () => setMap(created))
    created.on('mousemove', (event) => callbacks.current.onHover({ lng: event.lngLat.lng, lat: event.lngLat.lat }))
    created.on('click', (event) => callbacks.current.onClick({ lng: event.lngLat.lng, lat: event.lngLat.lat }))
    created.on('mouseout', () => callbacks.current.onHover(null))

    return () => {
      created.remove()
      layerRef.current = null
      setMap(null)
    }
  }, [])

  // Show the data, and again whenever it changes
  useEffect(() => {
    if (!map || !field || !scale) return

    if (layerRef.current) {
      layerRef.current.setField(field, scale)
    } else {
      layerRef.current = fieldLayer(field, scale)
      // Draw the data underneath the coastline, lakes and borders
      map.addLayer(layerRef.current, 'coastline')
    }
  }, [map, field, scale])

  return <div ref={containerRef} className="map" />
}

export default MapView
