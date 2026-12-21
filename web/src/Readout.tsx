import type { ColourScale } from './display.ts'
import { sampleField, type Field } from './weatherData.ts'

export interface Position {
  lng: number
  lat: number
}

interface Props {
  field: Field
  scale: ColourScale
  position: Position
}

/** Longitude as it appears on the map, between -180 and 180 */
const wrapLongitude = (lng: number) => ((((lng + 180) % 360) + 360) % 360) - 180

function Readout({ field, scale, position }: Props) {
  const lng = wrapLongitude(position.lng)
  const raw = sampleField(field, lng, position.lat)
  // Four significant figures: 12.34, 1013, 5512
  const value = raw === null ? 'no data' : `${Number(scale.convert(raw).toPrecision(4))} ${scale.unit}`

  const ns = position.lat >= 0 ? 'N' : 'S'
  const ew = lng >= 0 ? 'E' : 'W'

  return (
    <div className="readout">
      <strong>{value}</strong>
      <span>
        {Math.abs(position.lat).toFixed(2)}°{ns}, {Math.abs(lng).toFixed(2)}°{ew}
      </span>
    </div>
  )
}

export default Readout
