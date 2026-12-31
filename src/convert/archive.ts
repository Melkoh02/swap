import { AsyncZipDeflate, Zip, ZipPassThrough } from 'fflate'
import createReader from 'libarchive.js/src/webworker/wasm-gen/libarchive.js'
import wasm from 'libarchive.js/src/webworker/wasm-gen/libarchive.wasm?url'
import { formatOf, rename } from './formats'
import { cleanPath, tarEnd, tarEntry } from './tar'
import { sizeAfter } from './zip'
import { Problem, TABLE, type Job, type Result, type Tell } from './types'

export type Entry = { path: string; folder: boolean; data: Uint8Array<ArrayBuffer>; date: Date }

const FILE = 0o100000
const FOLDER = 0o040000

let module: ReturnType<typeof open> | undefined

async function open() {
  const lib = await createReader({ locateFile: () => new URL(wasm, self.location.href).href, print: () => {}, printErr: () => {} })
  const number = (count: number) => Array<'number'>(count).fill('number')
  return {
    lib,
    malloc: lib.cwrap<(size: number) => number>('malloc', 'number', number(1)),
    free: lib.cwrap<(at: number) => void>('free', null, number(1)),
    start: lib.cwrap<(at: number, size: number, password: null, locale: string) => number>('archive_open', 'number', ['number', 'number', 'string', 'string']),
    next: lib.cwrap<(archive: number) => number>('get_next_entry', 'number', number(1)),
    data: lib.cwrap<(archive: number, size: number) => number>('get_filedata', 'number', number(2)),
    close: lib.cwrap<(archive: number) => void>('archive_close', null, number(1)),
    size: lib.cwrap<(entry: number) => number>('archive_entry_size', 'number', number(1)),
    type: lib.cwrap<(entry: number) => number>('archive_entry_filetype', 'number', number(1)),
    name: lib.cwrap<(entry: number) => string>('archive_entry_pathname_utf8', 'string', number(1)),
    plainName: lib.cwrap<(entry: number) => string>('archive_entry_pathname', 'string', number(1)),
    locked: lib.cwrap<(entry: number) => number>('archive_entry_is_encrypted', 'number', number(1)),
    anyLocked: lib.cwrap<(archive: number) => number>('archive_read_has_encrypted_entries', 'number', number(1)),
    error: lib.cwrap<(archive: number) => string>('archive_error_string', 'string', number(1)),
  }
}

const LOCKED = 'This archive is locked with a password. Unpack it with the program that made it.'
const BROKEN = 'This archive could not be read to its end. It is damaged, or packed in a way Swap can’t open yet.'

/** What is inside, one file at a time, so only one is held unpacked. */
async function* unpack(bytes: Uint8Array): AsyncGenerator<Entry | null> {
  const c = await (module ??= open())
  const at = c.malloc(bytes.length)
  if (!at) throw new RangeError('Out of memory')
  c.lib.HEAPU8.set(bytes, at)
  const archive = c.start(at, bytes.length, null, 'en_US.UTF-8')
  if (!archive) {
    c.free(at)
    throw new Error('Not an archive')
  }
  try {
    for (let entry = c.next(archive); entry; entry = c.next(archive)) {
      if (c.locked(entry)) throw new Problem(LOCKED)
      const type = c.type(entry)
      const path = c.name(entry) || c.plainName(entry)
      if (type !== FILE && type !== FOLDER) {
        yield null
        continue
      }
      const size = c.size(entry)
      const date = dateOf(c.lib.HEAPU32, entry, size)
      let data = new Uint8Array()
      if (type === FILE && size) {
        const from = c.data(archive, size)
        if (from <= 0) throw from ? new Problem(c.anyLocked(archive) > 0 ? LOCKED : BROKEN) : new RangeError('Out of memory')
        data = c.lib.HEAPU8.slice(from, from + size) as Uint8Array<ArrayBuffer>
        c.free(from)
      }
      yield { path, folder: type === FOLDER, data, date }
    }
    // It stops the same way at the end and at a mistake. Only this tells them apart.
    const error = c.error(archive)
    if (/unrecognized/i.test(error)) throw new Error(error)
    if (c.anyLocked(archive) > 0) throw new Problem(LOCKED)
    if (error) throw new Problem(BROKEN)
    c.close(archive)
    c.free(at)
  } catch (error) {
    // What went wrong may have left the reader in disorder. The next archive gets a new one.
    module = undefined
    throw error
  }
}

/**
 * The reader has no call for a file's date, so it is taken from where the reader
 * keeps it. The size is kept beside it: if that is not there, neither is the date.
 */
function dateOf(memory: Uint32Array, entry: number, size: number) {
  const word = entry >>> 2
  const [date, zero] = memory.subarray(word + 12, word + 14)
  return memory[word + 26] === size && zero === 0 && date ? new Date(date * 1000) : new Date()
}

export async function convertArchive({ file, from, to }: Job, tell: Tell): Promise<Result> {
  if (to === TABLE) return listArchive(file)
  if (from === to && !/\.cb.$/i.test(file.name)) return { files: [file] }
  tell({ type: 'step', text: 'Unpacking…' })
  const packer = to === 'zip' ? zipper() : tarrer()
  let count = 0
  let skipped = 0
  try {
    for await (const entry of unpack(new Uint8Array(await file.arrayBuffer()))) {
      const path = entry && cleanPath(entry.path)
      if (!path) {
        if (!entry) skipped++
        continue
      }
      await packer.add({ ...entry, path })
      count++
    }
  } catch (error) {
    // A .gz can also hold one file, with no archive around it.
    if (from !== 'tgz' || count || error instanceof Problem) throw error
    const data = new Uint8Array(await new Response(file.stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())
    await packer.add({ path: file.name.replace(/\.[^.]+$/, '') || 'file', folder: false, data, date: new Date(file.lastModified) })
    count++
  }
  if (!count) throw new Problem('There is nothing in this archive, or it is damaged.')
  let blob = await packer.end()
  if (to === 'tgz') blob = await new Response(blob.stream().pipeThrough(new CompressionStream('gzip'))).blob()
  return {
    files: [new File([blob], rename(file.name, to), { type: formatOf(to).mime })],
    note: skipped ? `${skipped === 1 ? 'One shortcut' : `${skipped} shortcuts`} inside could not come along` : undefined,
  }
}

/** What is inside, as a table. */
async function listArchive(file: File): Promise<Result> {
  const rows = [['Name', 'Bytes']]
  for await (const entry of unpack(new Uint8Array(await file.arrayBuffer()))) {
    if (entry && !entry.folder) rows.push([entry.path, String(entry.data.length)])
  }
  const quoted = (cell: string) => `"${cell.replace(/"/g, '""')}"`
  return { files: [new File([rows.map((row) => row.map(quoted).join()).join('\r\n')], 'list.csv', { type: 'text/csv' })] }
}

/** Pressing these again only takes time. */
const PRESSED = /\.(jpe?g|png|webp|avif|heic|gif|mp[34]|m4[av]|mov|mkv|webm|ogg|flac|zip|7z|rar|gz|xz|docx|xlsx|pptx|epub|woff2?)$/i

function zipper() {
  const parts: BlobPart[] = []
  let failed: Error | null = null
  let finish = () => {}
  const done = new Promise<void>((resolve) => { finish = resolve })
  const zip = new Zip((error, data, final) => {
    if (error) failed = error
    else parts.push(data.slice())
    if (error || final) finish()
  })
  return {
    async add({ path, folder, data, date }: Entry) {
      const entry = folder || PRESSED.test(path) || !data.length ? new ZipPassThrough(folder ? `${path}/` : path) : new AsyncZipDeflate(path, { level: 6 })
      // Zip can't write years outside of these.
      entry.mtime = date.getFullYear() < 1980 || date.getFullYear() > 2099 ? new Date(1980, 0, 1) : date
      zip.add(sizeAfter(entry))
      entry.push(data, true)
      if (failed) throw failed
    },
    async end() {
      zip.end()
      await done
      if (failed) throw failed
      return new Blob(parts)
    },
  }
}

function tarrer() {
  let parts: BlobPart[] = []
  return {
    async add(entry: Entry) {
      parts.push(...tarEntry(entry))
      // The browser may move what is in a Blob out of memory.
      if (parts.length > 256) parts = [new Blob(parts)]
    },
    async end() {
      return new Blob([...parts, tarEnd()])
    },
  }
}
