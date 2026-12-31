import type { Entry } from './archive'

const BLOCK = 512
const bytes = (text: string) => new TextEncoder().encode(text)

/** Never above or beside the folder it is unpacked in, wherever the archive says it should go. */
export const cleanPath = (path: string) =>
  path.replace(/\\/g, '/').replace(/^[a-z]:/i, '').split('/').filter((part) => part && part !== '.' && part !== '..').join('/')

function header(name: Uint8Array, size: number, date: Date, type: string) {
  const block = new Uint8Array(BLOCK)
  const write = (at: number, text: string) => block.set(bytes(text), at)
  const octal = (value: number, length: number) => `${value.toString(8).padStart(length - 1, '0')}\0`
  block.set(name.subarray(0, 100))
  write(100, octal(type === '5' ? 0o755 : 0o644, 8))
  write(108, octal(0, 8))
  write(116, octal(0, 8))
  write(124, octal(size, 12))
  write(136, octal(Math.max(0, Math.floor(date.getTime() / 1000)), 12))
  // The sum is taken with spaces where it will stand.
  write(148, '        ')
  write(156, type)
  write(257, 'ustar\x0000')
  write(148, `${block.reduce((sum, byte) => sum + byte, 0).toString(8).padStart(6, '0')}\0 `)
  return block
}

const padding = (size: number) => new Uint8Array((BLOCK - (size % BLOCK)) % BLOCK)

/** "27 path=…": each line starts with its own length, that number included. */
function record(key: string, value: string) {
  const rest = bytes(` ${key}=${value}\n`).length
  let length = rest + String(rest).length
  if (String(length).length > String(rest).length) length++
  return bytes(`${length} ${key}=${value}\n`)
}

export function tarEntry({ path, folder, data, date }: Entry): Uint8Array<ArrayBuffer>[] {
  const full = folder ? `${path}/` : path
  const name = bytes(full)
  const parts: Uint8Array<ArrayBuffer>[] = []
  if (name.length > 100 || name.length !== full.length) {
    const long = record('path', full)
    parts.push(header(bytes('name'), long.length, date, 'x'), long, padding(long.length))
  }
  parts.push(header(name, data.length, date, folder ? '5' : '0'), data, padding(data.length))
  return parts
}

export const tarEnd = () => new Uint8Array(BLOCK * 2)
