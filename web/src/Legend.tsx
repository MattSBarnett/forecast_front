import { levelLabel, type ColourScale } from './display.ts'
import type { Field } from './weatherData.ts'

/** Tidy values to label along the bar: steps of 1, 2 or 5 (times a power of ten), giving at most six labels */
function ticks(low: number, high: number): number[] {
  const smallest = (high - low) / 5
  const magnitude = 10 ** Math.floor(Math.log10(smallest))
  const step = [1, 2, 5, 10].map((n) => n * magnitude).find((s) => s >= smallest)!

  const result = []
  for (let value = Math.ceil(low / step) * step; value <= high + step / 1e6; value += step) {
    result.push(Number(value.toFixed(6)))
  }
  return result
}

const css = ([r, g, b]: number[]) => `rgb(${Math.round(r * 255)} ${Math.round(g * 255)} ${Math.round(b * 255)})`

interface Props {
  field: Field
  scale: ColourScale
}

function Legend({ field, scale }: Props) {
  const { variable, level } = field
  const low = scale.stops[0].value
  const high = scale.stops[scale.stops.length - 1].value
  // Where along the bar a value sits, as a percentage
  const position = (value: number) => `${((value - low) / (high - low)) * 100}%`

  const gradient = scale.stops.map((stop) => `${css(stop.colour)} ${position(stop.value)}`).join(', ')
  const title = variable.levels.length > 1 ? `${variable.name}, ${levelLabel(variable, level)}` : variable.name

  return (
    <div className="legend">
      <div className="legend-title">
        {title} ({scale.unit})
      </div>
      <div className="legend-bar" style={{ background: `linear-gradient(to right, ${gradient})` }} />
      <div className="legend-ticks">
        {ticks(low, high).map((value) => (
          <span key={value} style={{ left: position(value) }}>
            {value}
          </span>
        ))}
      </div>
    </div>
  )
}

export default Legend
