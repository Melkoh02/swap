import { unzlibSync, zlibSync } from 'fflate'
import { formatOf, rename } from './formats'
import type { Job, Result } from './types'

/** The first four letters say what a font file is. */
const WOFF = 0x774f4646
const WOFF2 = 0x774f4632
const OTTO = 0x4f54544f
const COLLECTION = 0x74746366
const TRUETYPE = [0x00010000, 0x74727565]

const viewOf = (font: Uint8Array) => new DataView(font.buffer, font.byteOffset, font.byteLength)
const round = (size: number) => (size + 3) & ~3

export async function convertFont({ file, to }: Job): Promise<Result> {
  const bytes = new Uint8Array(await file.arrayBuffer())
  const kind = viewOf(bytes).getUint32(0)
  const plain = kind === WOFF ? unpackWoff(bytes) : kind === WOFF2 ? await (await import('woff2-encoder')).decompress(bytes) : bytes
  const fonts = kind === COLLECTION ? takeApart(bytes) : [plain]
  const files: File[] = []
  for (const [i, font] of fonts.entries()) {
    const flavor = viewOf(font).getUint32(0)
    if (flavor !== OTTO && !TRUETYPE.includes(flavor)) throw new Error('Not a font')
    const id = to === 'ttf' && flavor === OTTO ? 'otf' : to
    const made = to === 'woff2' ? await (await import('woff2-encoder')).compress(font) : to === 'woff' ? packWoff(font) : font
    files.push(new File([made as Uint8Array<ArrayBuffer>], rename(file.name, id, fonts.length > 1 ? i + 1 : undefined), { type: formatOf(id).mime }))
  }
  return { files, note: files.length > 1 ? `One file for each of its ${files.length} fonts` : undefined }
}

type Table = { tag: number; sum: number; data: Uint8Array }

/** The fonts in a collection share some of their tables. Here each gets all of its own. */
export function takeApart(collection: Uint8Array): Uint8Array[] {
  const from = viewOf(collection)
  return Array.from({ length: from.getUint32(8) }, (_, i) => {
    const start = from.getUint32(12 + i * 4)
    return assemble(from.getUint32(start), Array.from({ length: from.getUint16(start + 4) }, (_, t) => {
      const [tag, sum, offset, size] = [0, 4, 8, 12].map((step) => from.getUint32(start + 12 + t * 16 + step))
      const data = collection.subarray(offset, offset + size)
      if (data.length !== size) throw new Error('The font is cut short')
      return { tag, sum, data }
    }))
  })
}

/** WOFF is the same font, with each of its tables compressed. */
export function packWoff(font: Uint8Array): Uint8Array {
  const from = viewOf(font)
  const count = from.getUint16(4)
  const tables = Array.from({ length: count }, (_, i) => {
    const at = 12 + i * 16
    const [tag, sum, offset, size] = [0, 4, 8, 12].map((step) => from.getUint32(at + step))
    const data = font.subarray(offset, offset + size)
    if (data.length !== size) throw new Error('The font is cut short')
    const small = zlibSync(data, { level: 9 })
    return { tag, sum, size, data: small.length < size ? small : data }
  })
  const start = 44 + count * 20
  const woff = new Uint8Array(tables.reduce((end, { data }) => end + round(data.length), start))
  const into = viewOf(woff)
  into.setUint32(0, WOFF)
  into.setUint32(4, from.getUint32(0))
  into.setUint32(8, woff.length)
  into.setUint16(12, count)
  into.setUint32(16, tables.reduce((end, { size }) => end + round(size), 12 + count * 16))
  into.setUint16(20, 1)
  let offset = start
  tables.forEach(({ tag, sum, size, data }, i) => {
    ;[tag, offset, data.length, size, sum].forEach((value, step) => into.setUint32(44 + i * 20 + step * 4, value))
    woff.set(data, offset)
    offset += round(data.length)
  })
  return woff
}

export function unpackWoff(woff: Uint8Array): Uint8Array {
  const from = viewOf(woff)
  const count = from.getUint16(12)
  const tables = Array.from({ length: count }, (_, i) => {
    const [tag, offset, packed, size, sum] = [0, 4, 8, 12, 16].map((step) => from.getUint32(44 + i * 20 + step))
    const stored = woff.subarray(offset, offset + packed)
    const data = packed < size ? unzlibSync(stored) : stored
    if (data.length !== size) throw new Error('The font is cut short')
    return { tag, sum, data }
  })
  return assemble(from.getUint32(4), tables)
}

function assemble(flavor: number, tables: Table[]): Uint8Array {
  const count = tables.length
  const start = 12 + count * 16
  const font = new Uint8Array(tables.reduce((end, { data }) => end + round(data.length), start))
  const into = viewOf(font)
  const power = Math.floor(Math.log2(count))
  into.setUint32(0, flavor)
  into.setUint16(4, count)
  into.setUint16(6, 2 ** power * 16)
  into.setUint16(8, power)
  into.setUint16(10, count * 16 - 2 ** power * 16)
  let offset = start
  tables.forEach(({ tag, sum, data }, i) => {
    ;[tag, sum, offset, data.length].forEach((value, step) => into.setUint32(12 + i * 16 + step * 4, value))
    font.set(data, offset)
    offset += round(data.length)
  })
  return font
}
