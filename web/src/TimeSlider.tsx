import type { TimeEntry } from './weatherData.ts'

const timeFormat = new Intl.DateTimeFormat('en-GB', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'UTC',
})

interface Props {
  times: TimeEntry[]
  index: number
  onChange: (index: number) => void
}

function TimeSlider({ times, index, onChange }: Props) {
  const { step, validTime } = times[index]

  return (
    <div className="time-slider">
      <label htmlFor="time">
        {timeFormat.format(new Date(validTime))} UTC (+{step} h)
      </label>
      <input
        id="time"
        type="range"
        min={0}
        max={times.length - 1}
        value={index}
        onChange={(event) => onChange(Number(event.target.value))}
      />
    </div>
  )
}

export default TimeSlider
