import { formatOf, type FormatId } from './convert/formats'
import { TABLE, type Job, type Reply } from './convert/types'
import { useSwap } from './store'

/** What to put on the page for a file. */
export type Look =
  | { as: 'picture'; url: string; /** The file itself, not a smaller copy of it. */ exact: boolean }
  | { as: 'video' | 'audio'; url: string }
  | { as: 'pages'; urls: string[]; more: boolean }
  | { as: 'page'; html: string }
  | { as: 'text'; text: string; more: boolean }
  | { as: 'table'; rows: string[][]; more: boolean }
  | { as: 'font'; family: string }

const TEXT_LIMIT = 100_000
const ROW_LIMIT = 200
const PAGE_LIMIT = 10
/** What browsers show by themselves. */
const SHOWN: FormatId[] = ['jpg', 'png', 'webp', 'avif', 'gif', 'bmp', 'ico', 'svg']

/** One small conversion, in a worker of its own, into something the page can show. */
function through(file: File, from: FormatId, to: FormatId, signal: AbortSignal, change: Partial<Job> = {}) {
  return new Promise<File[]>((resolve, reject) => {
    signal.throwIfAborted()
    const worker = new Worker(new URL('./convert/worker.ts', import.meta.url), { type: 'module' })
    const end = () => worker.terminate()
    signal.addEventListener('abort', () => {
      end()
      reject(signal.reason)
    })
    worker.onmessage = ({ data }: MessageEvent<Reply>) => {
      if (data.type === 'done') resolve(data.result.files)
      else if (data.type === 'failed') reject(new Error(data.message))
      else return
      end()
    }
    worker.onerror = (event) => {
      event.preventDefault()
      end()
      reject(new Error('This file can’t be shown here.'))
    }
    const settings = { ...useSwap.getState().settings, side: 1600, most: 0, quality: 85, dpi: 96, strip: false }
    worker.postMessage({ file, from, to, settings, ...change } satisfies Job)
  })
}

/** The rows of a CSV as the converter writes it, where a quoted field may hold anything. */
export function rowsOf(csv: string, limit: number) {
  const rows: string[][] = [[]]
  for (const [, quoted, plain, end] of csv.matchAll(/(?:"((?:[^"]|"")*)"|([^,\r\n]*))(,|\r?\n|$)/g)) {
    rows.at(-1)!.push(quoted === undefined ? plain : quoted.replace(/""/g, '"'))
    if (end === ',') continue
    if (!end || rows.length > limit) break
    rows.push([])
  }
  return rows.filter((row) => row.length > 1 || row[0])
}

/** Addresses made here are let go of when the signal says so. */
export async function lookAt(file: File, id: FormatId, signal: AbortSignal): Promise<Look> {
  const url = (blob: Blob) => {
    const made = URL.createObjectURL(blob)
    signal.addEventListener('abort', () => URL.revokeObjectURL(made))
    return made
  }
  const asTable = async (csv: Blob): Promise<Look> => {
    const rows = rowsOf(await csv.text(), ROW_LIMIT)
    return { as: 'table', rows: rows.slice(0, ROW_LIMIT), more: rows.length > ROW_LIMIT }
  }
  const { kind } = formatOf(id)
  switch (kind) {
    case 'image': return { as: 'picture', exact: SHOWN.includes(id), url: url(SHOWN.includes(id) ? file : (await through(file, id, 'png', signal))[0]) }
    case 'video':
    case 'audio': return { as: kind, url: url(file) }
    case 'pdf': {
      const pages = await through(file, 'pdf', 'jpg', signal, { limit: PAGE_LIMIT + 1 })
      return { as: 'pages', urls: pages.slice(0, PAGE_LIMIT).map(url), more: pages.length > PAGE_LIMIT }
    }
    case 'archive': return asTable((await through(file, id, TABLE, signal))[0])
    case 'font': {
      const family = `look-${crypto.randomUUID()}`
      const face = await new FontFace(family, await file.arrayBuffer()).load()
      signal.throwIfAborted()
      document.fonts.add(face)
      signal.addEventListener('abort', () => document.fonts.delete(face))
      return { as: 'font', family }
    }
  }
  if (id === 'csv') return asTable(file)
  if (id === 'tsv' || id === 'xlsx') return asTable((await through(file, id, 'csv', signal))[0])
  if (id === 'docx' || id === 'epub' || id === 'html') return { as: 'page', html: alone(await (id === 'html' ? file : (await through(file, id, 'html', signal))[0]).text()) }
  const text = await file.slice(0, TEXT_LIMIT).text()
  return { as: 'text', text, more: file.size > TEXT_LIMIT }
}

/** A page that may load nothing from anywhere, so looking at it tells no website. */
export const alone = (html: string) =>
  html.replace(/^(<!doctype html>)?/i, '$1<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; img-src data:; style-src \'unsafe-inline\'"><meta name="color-scheme" content="light">')
