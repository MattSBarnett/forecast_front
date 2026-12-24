import type { HeaderLine } from './headers.ts'
import type { Selection } from './selection.ts'
import type { Grid } from './weatherData.ts'

/**
 * Where a message's values are within its bytes. Values that are compressed together make up a block,
 * which is the closest a value can be traced to. All positions are counted from 0.
 */
export interface Blocks {
  /** How many values are in a block. 1 if each has its own place */
  size: number
  /** How many values there are */
  values: number
  /** The first bit of each block, counted from the start of the message, and the one after its last */
  starts: ArrayLike<number>
  ends: ArrayLike<number>
}

/** Finds the blocks, or gives null for kinds of packing where that isn't possible */
export function findBlocks(message: Uint8Array, lines: HeaderLine[]): Blocks | null {
  const item = (name: string) => lines.find((line) => line.item?.name === name)?.item
  const number = (name: string) => Number(item(name)?.value ?? NaN)

  const data = item('codedValues')
  const values = number('numberOfValues')
  const bits = number('bitsPerValue')
  // With no bits every value is the same, and none are stored
  if (!data || !(values > 0) || !(bits > 0)) return null

  switch (number('dataRepresentationTemplateNumber')) {
    case 0:
      return simpleBlocks(data.start * 8, values, bits)
    case 42:
      return ccsdsBlocks(message.subarray(0, data.end), data.start * 8, values, {
        bits,
        blockSize: number('ccsdsBlockSize'),
        interval: number('ccsdsRsi'),
        flags: number('ccsdsFlags'),
      })
    default:
      return null
  }
}

/** Simple packing: the values one after another, all the same size */
function simpleBlocks(start: number, values: number, bits: number): Blocks {
  const starts = Float64Array.from({ length: values }, (_, i) => start + i * bits)
  return { size: 1, values, starts, ends: starts.map((bit) => bit + bits) }
}

interface CcsdsSettings {
  /** Bits in each value before compression */
  bits: number
  /** Values in a block */
  blockSize: number
  /** Blocks between values that are stored in full */
  interval: number
  flags: number
}

// Settings within ccsdsFlags
const DIFFERENCES = 8
const RESTRICTED = 16
const PADDED = 32

/**
 * CCSDS compression (CCSDS 121.0-B). Blocks have different lengths, and nothing in the file says where
 * they are, so the only way to find them is to read through from the start. The names of the ways a block
 * can be stored are from the standard.
 */
function ccsdsBlocks(message: Uint8Array, start: number, values: number, settings: CcsdsSettings): Blocks | null {
  const { bits, blockSize, interval, flags } = settings
  if (!(blockSize > 0) || !(interval > 0) || !(flags >= 0)) return null

  let at = start
  const limit = message.length * 8
  const read = (count: number) => {
    let value = 0
    for (; count > 0; count--, at++) value = value * 2 + ((message[at >> 3] >> (7 - (at & 7))) & 1)
    return value
  }
  /** Reads a number stored as that many 0s followed by a 1 */
  const readZeros = () => {
    const from = at
    while (at < limit && !((message[at >> 3] >> (7 - (at & 7))) & 1)) at++
    return at++ - from
  }

  // Each block starts by saying how it is stored
  let optionBits = bits > 16 ? 5 : bits > 8 ? 4 : 3
  if (flags & RESTRICTED && bits <= 4) optionBits = bits <= 2 ? 1 : 2
  const uncompressed = 2 ** optionBits - 1

  const count = Math.ceil(values / blockSize)
  const starts = new Float64Array(count)
  const ends = new Float64Array(count)

  for (let block = 0; block < count; ) {
    const place = block % interval
    if (place === 0 && flags & PADDED) at = Math.ceil(at / 8) * 8
    const from = at
    // The first block of each interval begins with a value in full, for the differences to start from
    const full = flags & DIFFERENCES && place === 0 ? 1 : 0
    let blocks = 1

    const option = read(optionBits)
    if (option === uncompressed) {
      at += blockSize * bits
    } else if (option > 0) {
      // "Split-sample": the high part of every value, then the low parts, which are all the same size
      at += full * bits
      for (let i = full; i < blockSize; i++) readZeros()
      at += (blockSize - full) * (option - 1)
    } else if (read(1)) {
      // "Second extension": values in pairs
      at += full * bits
      for (let i = 0; i < blockSize; i += 2) readZeros()
    } else {
      // "Zero block": one or more whole blocks where nothing changes
      at += full * bits
      const code = readZeros() + 1
      if (code < 5) blocks = code
      // 5 stands for the rest of the segment of 64 blocks
      else if (code === 5) blocks = Math.min(interval - place, 64 - (place % 64))
      else blocks = code - 1
    }

    // Running off the end means the data isn't as described
    if (at > limit) return null
    starts.fill(from, block, block + blocks)
    ends.fill(at, block, block + blocks)
    block += blocks
  }
  return { size: blockSize, values, starts, ends }
}

/** One block, or several that are stored as one because nothing changes in them */
export interface Block {
  /** Its values: the first one, and the one after the last */
  firstValue: number
  endValue: number
  /** The bytes with any part of it: the first one, and the one after the last */
  firstByte: number
  endByte: number
}

function getBlock({ size, values, starts, ends }: Blocks, index: number): Block {
  let first = index
  while (first > 0 && starts[first - 1] === starts[index]) first--
  let last = index
  while (last < starts.length - 1 && starts[last + 1] === starts[index]) last++
  return {
    firstValue: first * size,
    endValue: Math.min((last + 1) * size, values),
    firstByte: Math.floor(starts[index] / 8),
    endByte: Math.ceil(ends[index] / 8),
  }
}

/** The block a value is in */
export const blockOfValue = (blocks: Blocks, value: number) => getBlock(blocks, Math.floor(value / blocks.size))

/** The block a byte is in, or the first of them if it's shared. Null if it isn't in any */
export function blockAtByte(blocks: Blocks, byte: number): Block | null {
  const { starts, ends } = blocks
  // Blocks are in order, so the first that ends after the byte starts can be found by halving
  let low = 0
  let high = ends.length
  while (low < high) {
    const middle = (low + high) >> 1
    if (ends[middle] > byte * 8) high = middle
    else low = middle + 1
  }
  return low < starts.length && starts[low] < (byte + 1) * 8 ? getBlock(blocks, low) : null
}

/** Selects a block's values on the grid. If it runs over several rows, only the part in one of them */
export function selectBlock({ width }: Grid, { firstValue, endValue }: Block, row?: number): Selection {
  const wanted = row ?? Math.floor(firstValue / width)
  return {
    firstRow: wanted,
    lastRow: wanted,
    firstColumn: Math.max(firstValue - wanted * width, 0),
    lastColumn: Math.min(endValue - 1 - wanted * width, width - 1),
    finished: true,
    from: 'grid',
  }
}

/** The bytes holding the selected values, as a range for each row: the first one, and the one after the last */
export function bytesOfSelection(blocks: Blocks, { width }: Grid, selection: Selection): [number, number][] {
  const ranges: [number, number][] = []
  for (let row = selection.firstRow; row <= selection.lastRow; row++) {
    // The values along a row are together in the file, so everything between the ends is selected too
    const first = blockOfValue(blocks, row * width + selection.firstColumn)
    const last = blockOfValue(blocks, row * width + selection.lastColumn)
    ranges.push([first.firstByte, last.endByte])
  }
  return ranges
}
