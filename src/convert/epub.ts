import { strFromU8, strToU8, unzipSync, zipSync, type Zippable } from 'fflate'
import { XMLParser } from 'fast-xml-parser'
import type { Element, Root as Page } from 'hast'
import rehypeStringify from 'rehype-stringify'
import { unified } from 'unified'
import { escape, readPage, STYLE, titleOf } from './document'
import { toBase64 } from './pictures'
import { Problem } from './types'

const list = <T>(value: T | T[] | undefined): T[] => (value === undefined ? [] : Array.isArray(value) ? value : [value])

function each(node: Page | Element, visit: (element: Element) => void) {
  for (const child of node.children) {
    if (child.type !== 'element') continue
    visit(child)
    each(child, visit)
  }
}

/** Where a link inside a book leads, from the page it is on. */
const inside = (base: string, path: string) => decodeURIComponent(new URL(path, `book:///${base}`).pathname.slice(1))

export function readEpub(bytes: Uint8Array): Page {
  const files = unzipSync(bytes)
  const xml = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: '', removeNSPrefix: true })
  const open = (path: string) => {
    if (!files[path]) throw new Error(`No ${path} in the book`)
    return strFromU8(files[path])
  }
  if (files['META-INF/encryption.xml'] && /<\w*:?EncryptedData/.test(open('META-INF/encryption.xml')) && files['META-INF/rights.xml']) throw new Problem('This book is protected, so only its own shop’s app can open it.')
  const opf = list(xml.parse(open('META-INF/container.xml')).container.rootfiles.rootfile)[0]['full-path'] as string
  const book = xml.parse(open(opf)).package
  type Entry = { id: string; href: string; 'media-type': string }
  const entries = list<Entry>(book.manifest.item)
  const types = new Map(entries.map((entry) => [inside(opf, entry.href), entry['media-type']]))
  const whole: Page = { type: 'root', children: [] }
  for (const { idref } of list<{ idref: string }>(book.spine.itemref)) {
    const entry = entries.find(({ id }) => id === idref)
    if (!entry || !/html/.test(entry['media-type'])) continue
    const path = inside(opf, entry.href)
    if (!files[path]) continue
    // As XML, <title/> closes itself. Read as a web page it would swallow the rest.
    const page = readPage(open(path).replace(/<(title|script|style|a|p|div|span|i|b|em|strong|td|th)((?:\s[^<>]*)?)\/>/g, '<$1$2></$1>'))
    each(page, (element) => {
      const { src, href } = element.properties
      if (element.tagName === 'img' && typeof src === 'string' && !/^[a-z]+:/i.test(src)) {
        const picture = inside(path, src)
        if (files[picture]) element.properties.src = `data:${types.get(picture) ?? 'image/jpeg'};base64,${toBase64(files[picture])}`
      }
      // The pages become one, so links between them lead nowhere.
      if (element.tagName === 'a' && typeof href === 'string' && !/^[a-z]+:/i.test(href)) delete element.properties.href
    })
    whole.children.push(...page.children)
  }
  if (!whole.children.length) throw new Error('No pages in the book')
  return whole
}

const TYPES: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/gif': 'gif', 'image/webp': 'webp' }

export function writeEpub(page: Page, title: string): Uint8Array<ArrayBuffer> {
  const files: Zippable = {}
  const pictures: string[] = []
  each(page, (element) => {
    if (element.tagName === 'input') Object.assign(element, { tagName: 'span', children: [{ type: 'text', value: element.properties.checked ? '☑' : '☐' }], properties: {} })
    if (element.tagName !== 'img') return
    const [, type, data] = /^data:([^;,]+);base64,(.*)$/s.exec(String(element.properties.src)) ?? []
    // A book has to hold everything it shows.
    if (!type || !TYPES[type]) return void Object.assign(element, { tagName: 'span', properties: {}, children: [{ type: 'text', value: String(element.properties.alt ?? '') }] })
    const name = `picture${pictures.length + 1}.${TYPES[type]}`
    pictures.push(`<item id="p${pictures.length + 1}" href="${name}" media-type="${type}"/>`)
    files[`book/${name}`] = [Uint8Array.from(atob(data), (c) => c.charCodeAt(0)), { level: 0 }]
    element.properties.src = name
    element.properties.alt ??= ''
  })

  // A chapter starts at each main heading.
  const chapters: Page[] = [{ type: 'root', children: [] }]
  for (const child of page.children) {
    if (child.type === 'element' && child.tagName === 'h1' && chapters.at(-1)!.children.some((node) => node.type === 'element')) chapters.push({ type: 'root', children: [] })
    chapters.at(-1)!.children.push(child)
  }
  const writer = unified().use(rehypeStringify, { closeSelfClosing: true, tightSelfClosing: false, characterReferences: { useNamedReferences: false }, collapseEmptyAttributes: false })
  const xhtml = (name: string, body: string, extra = '') =>
    `<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE html>\n<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops">\n<head><title>${escape(name)}</title>${extra}</head>\n<body>${body}</body>\n</html>\n`
  const names = chapters.map((chapter, i) => titleOf(chapter) || (i ? `Chapter ${i + 1}` : title))
  chapters.forEach((chapter, i) => {
    files[`book/chapter${i + 1}.xhtml`] = strToU8(xhtml(names[i], writer.stringify(chapter), '<link rel="stylesheet" href="style.css"/>'))
  })
  files['book/style.css'] = strToU8(STYLE.replace(/body\{[^}]*\}/, 'body{line-height:1.5}'))
  files['book/nav.xhtml'] = strToU8(xhtml(title, `<nav epub:type="toc"><h1>${escape(title)}</h1><ol>${names.map((name, i) => `<li><a href="chapter${i + 1}.xhtml">${escape(name)}</a></li>`).join('')}</ol></nav>`))
  files['book/book.opf'] = strToU8(`<?xml version="1.0" encoding="UTF-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="id">
<metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="id">urn:uuid:${crypto.randomUUID()}</dc:identifier><dc:title>${escape(title)}</dc:title><dc:language>und</dc:language><meta property="dcterms:modified">${new Date().toISOString().slice(0, 19)}Z</meta></metadata>
<manifest><item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/><item id="style" href="style.css" media-type="text/css"/>${chapters.map((_, i) => `<item id="c${i + 1}" href="chapter${i + 1}.xhtml" media-type="application/xhtml+xml"/>`).join('')}${pictures.join('')}</manifest>
<spine>${chapters.map((_, i) => `<itemref idref="c${i + 1}"/>`).join('')}</spine>
</package>
`)
  // Readers look for this first, and uncompressed.
  return zipSync({
    mimetype: [strToU8('application/epub+zip'), { level: 0 }],
    'META-INF/container.xml': strToU8('<?xml version="1.0"?>\n<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="book/book.opf" media-type="application/oebps-package+xml"/></rootfiles></container>\n'),
    ...files,
  }) as Uint8Array<ArrayBuffer>
}
