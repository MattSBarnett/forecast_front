import type { Block, Blocks } from './blocks.ts'
import type { Selection } from './selection.ts'

interface Props {
  /** Null if the values can't be traced to their bytes */
  blocks: Blocks | null
  selection: Selection | null
  /** The block of the selected point, if just one is selected */
  block: Block | null
}

/** Says how the highlighted bytes are linked to the selected points */
function BlockNote({ blocks, selection, block }: Props) {
  if (!selection) {
    return (
      <p className="hint">
        Click a header or the map to see its bytes, or click a byte to see its header or its points on the map
      </p>
    )
  }
  if (!blocks) return <p>This kind of packing can't be traced from points to bytes yet.</p>
  if (!block) return <p>The highlighted bytes hold the selected points.</p>

  const bytes = `bytes ${(block.firstByte + 1).toLocaleString('en')} to ${block.endByte.toLocaleString('en')}`
  const count = block.endValue - block.firstValue
  if (count === 1) return <p>This point is stored in {bytes}.</p>
  return (
    <p>
      This point is in {bytes}, compressed together with its neighbours: {count.toLocaleString('en')} points, shown by
      the dashed line.
    </p>
  )
}

export default BlockNote
