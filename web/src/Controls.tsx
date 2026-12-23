import { levelLabel } from './display.ts'
import type { Variable } from './weatherData.ts'

interface Props {
  variables: Variable[]
  variable: Variable
  level: number
  onVariable: (id: string) => void
  onLevel: (level: number) => void
  gribOpen: boolean
  onGrib: (open: boolean) => void
  /** Clears the selected values, or null if there are none */
  onClear: (() => void) | null
}

function Controls({ variables, variable, level, onVariable, onLevel, gribOpen, onGrib, onClear }: Props) {
  // Pressure levels are listed from the ground upwards, so highest pressure first
  const levels = variable.levels
    .map((l) => l.level)
    .sort((a, b) => (variable.levelType === 'isobaricInhPa' ? b - a : a - b))

  return (
    <div className="controls">
      <label>
        Variable
        <select value={variable.id} onChange={(event) => onVariable(event.target.value)}>
          {[...variables]
            .sort((a, b) => a.name.localeCompare(b.name))
            .map((v) => (
              <option key={v.id} value={v.id}>
                {v.name}
              </option>
            ))}
        </select>
      </label>
      {levels.length > 1 && (
        <label>
          Level
          <select value={level} onChange={(event) => onLevel(Number(event.target.value))}>
            {levels.map((l) => (
              <option key={l} value={l}>
                {levelLabel(variable, l)}
              </option>
            ))}
          </select>
        </label>
      )}
      <button type="button" onClick={() => onGrib(!gribOpen)}>
        {gribOpen ? 'Hide GRIB text' : 'Show GRIB text'}
      </button>
      {onClear && (
        <button type="button" onClick={onClear}>
          Clear selection
        </button>
      )}
    </div>
  )
}

export default Controls
