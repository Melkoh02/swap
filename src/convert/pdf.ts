import { getDocument, GlobalWorkerOptions, type PDFDocumentProxy, type PDFPageProxy } from 'pdfjs-dist'
import Reader from 'pdfjs-dist/build/pdf.worker.mjs?worker'
import { formatOf, rename } from './formats'
import { Problem, type Job, type Result, type Tell } from './types'

GlobalWorkerOptions.workerPort = new Reader()

/** Fonts, character tables and picture codecs that only some PDFs need. Each is fetched when one does. */
const EXTRAS = {
  ...import.meta.glob<string>('/node_modules/pdfjs-dist/cmaps/*.bcmap', { query: '?url', import: 'default', eager: true }),
  ...import.meta.glob<string>('/node_modules/pdfjs-dist/standard_fonts/*.{pfb,ttf}', { query: '?url', import: 'default', eager: true }),
  ...import.meta.glob<string>('/node_modules/pdfjs-dist/wasm/*.wasm', { query: '?url', import: 'default', eager: true }),
}

class Extras {
  async fetch({ filename }: { filename: string }) {
    const path = Object.keys(EXTRAS).find((key) => key.endsWith(`/${filename}`))
    if (!path) throw new Error(`No ${filename}`)
    const response = await fetch(new URL(EXTRAS[path], self.location.href))
    if (!response.ok) throw new Error(`Could not get ${filename}`)
    return new Uint8Array(await response.arrayBuffer())
  }
}

type Surface = { canvas: OffscreenCanvas | null; context: OffscreenCanvasRenderingContext2D | null }

/** The one that comes with the reader makes canvases on a page, and here is none. */
class Canvases {
  create(width: number, height: number): Surface {
    const canvas = new OffscreenCanvas(width, height)
    return { canvas, context: canvas.getContext('2d') }
  }
  getNoAlphaContext(canvas: OffscreenCanvas) {
    return canvas.getContext('2d', { alpha: false })
  }
  reset(surface: Surface, width: number, height: number) {
    Object.assign(surface.canvas!, { width, height })
  }
  destroy(surface: Surface) {
    Object.assign(surface.canvas!, { width: 0, height: 0 })
    surface.canvas = surface.context = null
  }
}

/** Browsers refuse to draw much more than this at once. */
const MOST_PIXELS = 100e6

export async function convertPdf({ file, to, settings, limit = Infinity }: Job, tell: Tell): Promise<Result> {
  const task = getDocument({
    data: new Uint8Array(await file.arrayBuffer()), BinaryDataFactory: Extras, CanvasFactory: Canvases, useWorkerFetch: false,
    // Letters are drawn as shapes, since fonts can't be added to a page from here.
    disableFontFace: true, useSystemFonts: false,
  })
  let pdf: PDFDocumentProxy
  try {
    pdf = await task.promise
  } catch (error) {
    if ((error as Error).name === 'PasswordException') throw new Problem('This PDF is locked with a password. Save a copy without one first.')
    throw error
  }
  try {
    const pages = Array.from({ length: Math.min(pdf.numPages, limit) }, (_, i) => i + 1)
    if (to === 'txt') {
      const texts: string[] = []
      for (const number of pages) {
        texts.push(await pageText(await pdf.getPage(number)))
        tell({ type: 'progress', value: number / pages.length })
      }
      const text = texts.join('\n\n').trim()
      if (!text) throw new Problem('There is no text in this PDF, only pictures of pages.')
      return { files: [new File([`${text}\n`], rename(file.name, to), { type: 'text/plain' })] }
    }
    const files: File[] = []
    for (const number of pages) {
      const blob = await drawPage(await pdf.getPage(number), settings.dpi, formatOf(to).mime, settings.quality)
      files.push(new File([blob], rename(file.name, to, pages.length > 1 ? number : undefined), { type: blob.type }))
      tell({ type: 'progress', value: number / pages.length })
    }
    return { files }
  } finally {
    await task.destroy()
  }
}

async function drawPage(page: PDFPageProxy, dpi: number, type: string, quality: number) {
  const full = page.getViewport({ scale: dpi / 72 })
  const scale = (dpi / 72) * Math.min(1, Math.sqrt(MOST_PIXELS / (full.width * full.height)))
  const viewport = page.getViewport({ scale })
  const canvas = new OffscreenCanvas(Math.max(1, Math.round(viewport.width)), Math.max(1, Math.round(viewport.height)))
  // The types only know canvases on a page.
  await page.render({ canvas: canvas as unknown as HTMLCanvasElement, viewport, background: '#fff' }).promise
  page.cleanup()
  return canvas.convertToBlob({ type, quality: quality / 100 })
}

async function pageText(page: PDFPageProxy) {
  const { items } = await page.getTextContent()
  let text = ''
  let before: { y: number; height: number } | undefined
  for (const item of items) {
    if (!('str' in item)) continue
    const y = item.transform[5] as number
    // More room than a line needs means a new paragraph.
    if (before && item.str && text.endsWith('\n') && !text.endsWith('\n\n') && before.y - y > before.height * 1.9) text += '\n'
    text += item.str
    if (item.hasEOL) text += '\n'
    if (item.str.trim()) before = { y, height: item.height || before?.height || 10 }
  }
  page.cleanup()
  // Some PDFs hold joined letters, or signs that only look like a kanji. Those can't be searched for.
  return text.replace(/[\u2F00-\u2FDF\uFB00-\uFB06]/g, (sign) => sign.normalize('NFKC')).replace(/[ \t]+$/gm, '').trim()
}
