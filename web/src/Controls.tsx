import { levelLabel } from './display.ts'
import type { Variable } from './weatherData.ts'

interface Props {
  variables: Variable[]
  variable: Variable
  level: number
  onVariable: (id: string) => void
  onLevel: (level: number) => void
}

function Controls({ variables, variable, level, onVariable, onLevel }: Props) {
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
    </div>
  )
}

export default Controls
