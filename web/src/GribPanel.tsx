import { useEffect, useState } from 'react'
import { findTime, loadHeader, type Catalogue, type Variable } from './weatherData.ts'

interface Props {
  catalogue: Catalogue
  variable: Variable
  level: number
  validTime: string
}

/** The GRIB message behind what's on the map, as plain text */
function GribPanel({ catalogue, variable, level, validTime }: Props) {
  // A derived variable isn't in any file, so show the messages it was worked out from
  const sources = variable.derivedFrom ? [variable.derivedFrom.u, variable.derivedFrom.v] : [variable]
  const [choice, setChoice] = useState(0)
  const source = sources[choice] ?? sources[0]
  const file = findTime(source, level, validTime)?.header

  const [text, setText] = useState('')
  useEffect(() => {
    if (!file) return
    // Set when another message is wanted, so a slow download can't overwrite it
    let outOfDate = false
    loadHeader(catalogue, file)
      .then((loaded) => !outOfDate && setText(loaded))
      .catch((error) => {
        console.error('Could not load the GRIB header', error)
        if (!outOfDate) setText('Could not load this message')
      })
    return () => {
      outOfDate = true
    }
  }, [catalogue, file])

  return (
    <aside className="grib-panel">
      {sources.length > 1 && (
        <label>
          {variable.name} is worked out from two messages. Showing{' '}
          <select value={sources.indexOf(source)} onChange={(event) => setChoice(Number(event.target.value))}>
            {sources.map((s, i) => (
              <option key={s.id} value={i}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
      )}
      <pre>{file ? text : 'No GRIB text for this field. Run convert.py again to create it.'}</pre>
    </aside>
  )
}

export default GribPanel
