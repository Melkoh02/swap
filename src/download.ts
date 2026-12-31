import { Zip, ZipPassThrough } from 'fflate'
import { sizeAfter } from './convert/zip'
import { notify } from './store'

function save(blob: Blob, name: string) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000)
}

/** The plain zip format can't hold more. */
const ZIP_LIMIT = 4e9

export async function download(files: File[]) {
  if (files.length === 1) return save(files[0], files[0].name)
  if (files.reduce((sum, file) => sum + file.size, 0) > ZIP_LIMIT) return notify('Together these are too big for one zip file. Download them one by one.')
  try {
    save(await zip(files), 'swap.zip')
  } catch (error) {
    console.warn('The zip could not be made', error)
    notify('The zip file could not be made. Download the files one by one.')
  }
}

/** One PDF with the pages of all of these. */
export async function joinPdfs(files: File[], name: string) {
  try {
    const { PDFDocument } = await import('pdf-lib')
    const whole = await PDFDocument.create()
    for (const file of files) {
      const part = await PDFDocument.load(await file.arrayBuffer())
      for (const page of await whole.copyPages(part, part.getPageIndices())) whole.addPage(page)
    }
    return new File([await whole.save() as Uint8Array<ArrayBuffer>], name, { type: 'application/pdf' })
  } catch (error) {
    console.warn('The PDFs could not be joined', error)
    notify('These could not be joined into one PDF. Check your connection and try again, or download them one by one.')
  }
}

/** Two photos called IMG_1 from different folders both have to fit in. */
export function uniqueNames(names: string[]) {
  const used = new Set<string>()
  return names.map((name) => {
    const [, base, end] = /^(.*?)(\.[^.]*)?$/s.exec(name)!
    let free = name
    // Windows takes a.jpg and A.JPG for the same file.
    for (let n = 2; used.has(free.toLowerCase()); n++) free = `${base} (${n})${end ?? ''}`
    used.add(free.toLowerCase())
    return free
  })
}

/** Nothing is compressed again: pictures, video and sound already are. */
export async function zip(files: File[]) {
  const names = uniqueNames(files.map((file) => file.name))
  const parts: BlobPart[] = []
  let failed: Error | null = null
  const archive = new Zip((error, data) => {
    if (error) failed = error
    else parts.push(data.slice())
  })
  for (const [i, file] of files.entries()) {
    const entry = new ZipPassThrough(names[i])
    archive.add(sizeAfter(entry))
    const reader = file.stream().getReader()
    for (let next = await reader.read(); !next.done; next = await reader.read()) {
      entry.push(next.value)
      if (parts.length > 256) parts.splice(0, parts.length, new Blob(parts))
    }
    entry.push(new Uint8Array(), true)
  }
  archive.end()
  if (failed) throw failed
  return new Blob(parts, { type: 'application/zip' })
}
