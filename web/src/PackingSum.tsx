import type { Selection } from './selection.ts'
import { decimalsFor, fileValue, packedNumber, type Field, type Packing } from './weatherData.ts'

interface Props {
  field: Field
  packing: Packing
  selection: Selection | null
}

/** How a packed number becomes a real value: the sum for the selected one, or how it works in general */
function PackingSum({ field, packing, selection }: Props) {
  const { units } = field.variable
  const decimals = decimalsFor(field, packing)
  const reference = packing.reference.toFixed(decimals)
  const step = Number(packing.step.toPrecision(6))

  const single =
    selection && selection.firstRow === selection.lastRow && selection.firstColumn === selection.lastColumn
  if (!single) {
    return (
      <p>
        Value = {reference} + number × {step}, in {units}
      </p>
    )
  }

  const index = selection.firstRow * field.grid.width + selection.firstColumn
  return (
    <p>
      {reference} + <strong>{packedNumber(field, packing, index)}</strong> × {step} ={' '}
      <strong>
        {fileValue(field, packing, index).toFixed(decimals)} {units}
      </strong>
    </p>
  )
}

export default PackingSum
