import type { Root as Page } from 'hast'
import type { Root } from 'mdast'
import rehypeParse from 'rehype-parse'
import rehypeRemark from 'rehype-remark'
import rehypeSanitize, { defaultSchema } from 'rehype-sanitize'
import rehypeStringify from 'rehype-stringify'
import remarkGfm from 'remark-gfm'
import remarkParse from 'remark-parse'
import remarkRehype from 'remark-rehype'
import remarkStringify from 'remark-stringify'
import { unified } from 'unified'
import { formatOf, rename, type FormatId } from './formats'
import { readText } from './text'
import { LOCKED_DOCUMENT, Problem, type Job, type Result, type Tell } from './types'

/*
 * Every document becomes a tree of headings, paragraphs, lists and tables, and
 * each format is written from that. The words, pictures and structure come
 * across. The exact layout of a Word page does not.
 */

/** Scripts go, and so does what is not shown on the page. Pictures inside the file stay. */
const SAFE = { ...defaultSchema, clobberPrefix: '', strip: ['script', 'style', 'title', 'head'], protocols: { ...defaultSchema.protocols, src: [...(defaultSchema.protocols?.src ?? []), 'data'] } }

export async function convertDocument({ file, from, to }: Job, tell: Tell): Promise<Result> {
  if (from === to) return { files: [file] }
  const save = (content: BlobPart) => new File([content], rename(file.name, to), { type: formatOf(to).mime })
  const name = file.name.replace(/\.[^.]+$/, '')
  const page = await readDocument(file, from)
  if (to === 'html') return { files: [save(writePage(page, titleOf(page) || name))] }
  if (to === 'epub') return { files: [save((await import('./epub')).writeEpub(page, titleOf(page) || name))] }
  const tree = toTree(page)
  if (!tree.children.length) throw new Problem('This document is empty.')
  if (to === 'md') return { files: [save(writeMarkdown(tree))] }
  if (to === 'txt') return { files: [save((await import('./plain')).writePlain(tree))] }
  tell({ type: 'step', text: 'Getting the document converter…' })
  const { collectPictures } = await import('./pictures')
  const { pictures, missing } = await collectPictures(tree)
  const content = to === 'pdf' ? await (await import('./write-pdf')).writePdf(tree, pictures, name) : await (await import('./write-word')).writeWord(tree, pictures, name)
  return { files: [save(content)], note: missing ? `${missing === 1 ? 'One picture is' : `${missing} pictures are`} left out, since the document only links to ${missing === 1 ? 'it' : 'them'}` : undefined }
}

async function readDocument(file: File, from: FormatId): Promise<Page> {
  if (from === 'docx' || from === 'pptx') {
    // With a password, Office puts the whole file inside one of its old kind.
    const start = new Uint8Array(await file.slice(0, 4).arrayBuffer())
    if (String(start) === '208,207,17,224') throw new Problem(LOCKED_DOCUMENT)
  }
  if (from === 'epub') return (await import('./epub')).readEpub(new Uint8Array(await file.arrayBuffer()))
  if (from === 'docx') {
    const { default: mammoth } = await import('mammoth')
    const { value } = await mammoth.convertToHtml({ arrayBuffer: await file.arrayBuffer() })
    return readPage(value)
  }
  if (from === 'odt' || from === 'pptx' || from === 'fb2') {
    const { readFb2, readOdt, readPptx } = await import('./office')
    const read = { odt: readOdt, pptx: readPptx, fb2: readFb2 }[from]
    return readPage(read(new Uint8Array(await file.arrayBuffer())))
  }
  if (from === 'rtf') return readPage((await import('./rtf')).readRtf(new Uint8Array(await file.arrayBuffer())))
  const text = (await readText(file)).replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n')
  return from === 'html' ? readPage(text) : from === 'md' ? readMarkdown(text) : fromPlain(text)
}

export const readPage = (html: string): Page => {
  const reader = unified().use(rehypeParse).use(rehypeSanitize, SAFE)
  return reader.runSync(reader.parse(html))
}

export function readMarkdown(text: string): Page {
  // What is written as HTML inside is made part of the page, and then cleaned with the rest.
  const reader = unified().use(remarkParse).use(remarkGfm).use(remarkRehype, { allowDangerousHtml: true }).use(rehypeStringify, { allowDangerousHtml: true })
  return readPage(String(reader.processSync(text)))
}

export const fromPlain = (text: string): Page => ({
  type: 'root',
  children: text.split(/\n[ \t]*\n+/).filter((part) => part.trim()).map((part) => ({
    type: 'element', tagName: 'p', properties: {},
    children: part.replace(/^\n+|\s+$/g, '').split('\n').flatMap((line, i) => [
      ...(i ? [{ type: 'element' as const, tagName: 'br', properties: {}, children: [] }] : []),
      { type: 'text' as const, value: line },
    ]),
  })),
})

export const toTree = (page: Page): Root => unified().use(rehypeRemark).runSync(structuredClone(page)) as Root

export const writeMarkdown = (tree: Root) => unified().use(remarkGfm).use(remarkStringify, { bullet: '-', rule: '-' }).stringify(tree)

export const titleOf = (page: Page): string => {
  const text = (node: Page | Page['children'][number]): string => (node.type === 'text' ? node.value : 'children' in node ? node.children.map(text as never).join('') : '')
  const find = (node: Page | Page['children'][number]): string | undefined => {
    if (node.type === 'element' && node.tagName === 'h1') return text(node).trim()
    if ('children' in node) for (const child of node.children) { const found = find(child as never); if (found) return found }
  }
  return find(page) ?? ''
}

export const escape = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

export const STYLE = `body{max-width:42rem;margin:2rem auto;padding:0 1rem;font:1.05rem/1.6 system-ui,sans-serif}img{max-width:100%;height:auto}table{border-collapse:collapse}th,td{border:1px solid #999;padding:.3rem .6rem;text-align:left}pre{overflow:auto;padding:.8rem;background:#8882}blockquote{margin-inline:0;padding-left:1rem;border-left:3px solid #999}`

export const writePage = (page: Page, title: string) =>
  `<!doctype html>\n<html>\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width">\n<title>${escape(title)}</title>\n<style>${STYLE}</style>\n</head>\n<body>\n${unified().use(rehypeStringify).stringify(page)}\n</body>\n</html>\n`
