import type { Variable } from './weatherData.ts'

/** Who to thank for the data on the map, when we know. Nothing for data of unknown origin, such as your own files */
function Credit({ variable }: { variable: Variable }) {
  if (variable.centre !== 'ecmf') return null

  return (
    <div className="credit">
      Data: <a href="https://www.ecmwf.int/en/forecasts/datasets/open-data">ECMWF</a> open data (
      <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>), converted for display
    </div>
  )
}

export default Credit
