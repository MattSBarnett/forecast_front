import type { Map, MapMouseEvent } from 'maplibre-gl'
import type { Position } from './Readout.tsx'

/** Called with two opposite corners as the box is dragged, and once more when it's finished */
export type OnBox = (start: Position, end: Position, finished: boolean) => void

/** Lets a box be drawn on the map with Shift + drag, until the function it returns is called */
export function dragBox(map: Map, onBox: OnBox): () => void {
  // Shift + drag normally zooms to the box
  map.boxZoom.disable()
  let stop = () => {}

  const press = (event: MapMouseEvent) => {
    if (!event.originalEvent.shiftKey || event.originalEvent.button !== 0) return
    // Neither move the map nor select the text beside it
    event.preventDefault()
    event.originalEvent.preventDefault()

    const start = event.lngLat
    let end = start
    map.getCanvas().style.cursor = 'crosshair'

    // Listen to the whole window, so the drag carries on if it leaves the map
    const move = ({ clientX, clientY }: MouseEvent) => {
      const { left, top } = map.getContainer().getBoundingClientRect()
      end = map.unproject([clientX - left, clientY - top])
      onBox(start, end, false)
    }
    const release = () => {
      stop()
      onBox(start, end, true)
    }
    stop = () => {
      window.removeEventListener('mousemove', move)
      window.removeEventListener('mouseup', release)
      map.getCanvas().style.cursor = ''
    }
    window.addEventListener('mousemove', move)
    window.addEventListener('mouseup', release)
  }
  map.on('mousedown', press)

  return () => {
    stop()
    map.off('mousedown', press)
    map.boxZoom.enable()
  }
}
