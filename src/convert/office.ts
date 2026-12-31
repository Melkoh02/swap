import { strFromU8, unzipSync } from 'fflate'
import { escape } from './document'
import { toBase64 } from './pictures'
import { joinRuns, nest, type Point } from './lists'
import { rowsIn } from './ods'
import { all, child, decodeXml, inner, readXml, textOf, type Node } from './xml'
import { LOCKED_DOCUMENT, Problem } from './types'

/*
 * OpenDocument text, PowerPoint and FictionBook files, read as a web page. That is
 * what the rest of the converter starts from.
 */

const PICTURES: Record<string, string> = { png: 'png', jpg: 'jpeg', jpeg: 'jpeg', gif: 'gif', webp: 'webp', bmp: 'bmp', svg: 'svg+xml' }

/** Drawings no browser shows, such as WMF, are left out. */
function picture(name: string, data: Uint8Array | undefined, alt = '') {
  const type = PICTURES[name.split('.').pop()!.toLowerCase()]
  return data && type ? `<img src="data:image/${type};base64,${toBase64(data)}" alt="${escape(alt)}">` : ''
}

function open(bytes: Uint8Array) {
  const files = unzipSync(bytes)
  return { files, xml: (path: string) => (files[path] ? readXml(strFromU8(files[path])) : undefined) }
}

const wrap = (text: string, tags: string[]) => tags.reduce((within, tag) => `<${tag}>${within}</${tag}>`, text)

export function readOdt(bytes: Uint8Array): string {
  const { files, xml } = open(bytes)
  if (files['META-INF/manifest.xml'] && /encryption-data/.test(strFromU8(files['META-INF/manifest.xml']))) throw new Problem(LOCKED_DOCUMENT)
  const content = xml('content.xml')
  if (!content) throw new Error('No content.xml')
  const sources = [xml('styles.xml'), content].filter((source) => !!source)
  const styles = new Map(sources.flatMap((source) => all(source, 'style:style')).map((style) => [style.attributes['style:name'], style]))
  const numbered = new Set(sources.flatMap((source) => all(source, 'text:list-style')).filter((list) => child(list, 'text:list-level-style-number')).map((list) => list.attributes['style:name']))

  function marks(name: string | undefined, depth = 0): string[] {
    const style = name ? styles.get(name) : undefined
    if (!style || depth > 10) return []
    const look = child(style, 'style:text-properties')?.attributes ?? {}
    const above = marks(style.attributes['style:parent-style-name'], depth + 1)
    const set = (tag: string, value: string | undefined, plain: string) => (value === undefined ? above.includes(tag) : value !== plain) ? [tag] : []
    return [...set('strong', look['fo:font-weight'], 'normal'), ...set('em', look['fo:font-style'], 'normal'), ...set('del', look['style:text-line-through-style'], 'none')]
  }
  const isTitle = (name: string | undefined): boolean => name === 'Title' || (!!name && styles.get(name)?.attributes['style:parent-style-name'] === 'Title')

  const inline = (node: Node): string => joinRuns(node.children.map((one): string => {
    if (typeof one === 'string') return escape(one.replace(/\s+/g, ' '))
    const { attributes } = one
    switch (one.name) {
      case 'text:s': return '\u00a0'.repeat(Math.min(100, +(attributes['text:c'] ?? 1)))
      case 'text:tab': return ' '
      case 'text:line-break': return '<br>'
      case 'text:span': return wrap(inline(one), marks(attributes['text:style-name']))
      case 'text:a': return `<a href="${escape(attributes['xlink:href'] ?? '')}">${inline(one)}</a>`
      case 'draw:frame': {
        const image = child(one, 'draw:image')
        const path = image?.attributes['xlink:href']?.replace(/^\.\//, '')
        if (path) return picture(path, files[path], child(one, 'svg:desc') ? textOf(child(one, 'svg:desc')!) : '')
        const box = child(one, 'draw:text-box')
        return box ? inline(box) : ''
      }
      case 'text:note': return ` (${all(one, 'text:note-body').map((body) => escape(textOf(body).trim())).join(' ')})`
      case 'office:annotation': case 'text:tracked-changes': return ''
      default: return inline(one)
    }
  }).join(''))

  const blocks = (node: Node, list?: string): string => inner(node).map((one): string => {
    const style = one.attributes['text:style-name']
    switch (one.name) {
      case 'text:h': {
        const level = Math.min(6, Math.max(1, +(one.attributes['text:outline-level'] ?? 1)))
        return `<h${level}>${inline(one)}</h${level}>`
      }
      case 'text:p': return isTitle(style) ? `<h1>${inline(one)}</h1>` : `<p>${wrap(inline(one), marks(style))}</p>`
      case 'text:list': {
        // A list inside another one often leaves its look to it.
        const look = style ?? list
        const tag = look && numbered.has(look) ? 'ol' : 'ul'
        return `<${tag}>${inner(one).filter(({ name }) => name === 'text:list-item').map((item) => `<li>${blocks(item, look)}</li>`).join('')}</${tag}>`
      }
      case 'table:table': return `<table>${rowsIn(one, 'table:table-row').map((row, r) => `<tr>${inner(row).filter(({ name }) => name === 'table:table-cell' || name === 'table:covered-table-cell').map((cell) => `<${r ? 'td' : 'th'}>${blocks(cell)}</${r ? 'td' : 'th'}>`).join('')}</tr>`).join('')}</table>`
      case 'draw:frame': return `<p>${inline({ ...one, children: [one] })}</p>`
      case 'text:tracked-changes': case 'office:forms': return ''
      default: return blocks(one, list)
    }
  }).join('\n')

  const body = all(content, 'office:text')[0]
  if (!body) throw new Error('No text in the document')
  return blocks(body)
}

export function readPptx(bytes: Uint8Array): string {
  const { files, xml } = open(bytes)
  const links = (path: string) => {
    const [, folder, name] = /^(.*\/)([^/]+)$/.exec(path)!
    const found = xml(`${folder}_rels/${name}.rels`)
    return new Map((found ? inner(found) : []).map(({ attributes }) => [attributes.Id, new URL(attributes.Target, `zip:///${folder}`).pathname.replace(/^\/+/, '')]))
  }
  const deck = xml('ppt/presentation.xml')
  if (!deck) throw new Error('No presentation in the file')
  const slides = links('ppt/presentation.xml')

  const line = (paragraph: Node, plain = false) => joinRuns(inner(paragraph).map((run) => {
    if (run.name === 'a:br') return '<br>'
    if (run.name !== 'a:r' && run.name !== 'a:fld') return ''
    const words = escape(child(run, 'a:t') ? textOf(child(run, 'a:t')!) : '')
    const look = child(run, 'a:rPr')?.attributes ?? {}
    const on = (value: string | undefined) => value === '1' || value === 'true'
    return plain || !words.trim() ? words : wrap(words, [...(on(look.b) ? ['strong'] : []), ...(on(look.i) ? ['em'] : [])])
  }).join(''))

  const points = (paragraphs: Node[]) => nest(paragraphs.flatMap((paragraph): Point[] => {
    const words = line(paragraph)
    const look = child(paragraph, 'a:pPr')
    return words.trim() ? [{ level: +(look?.attributes.lvl ?? 0), ordered: !!child(look, 'a:buAutoNum'), html: words }] : []
  }))

  return all(deck, 'p:sldId').flatMap(({ attributes }) => {
    const path = slides.get(attributes['r:id'])
    const slide = path && xml(path)
    if (!slide) return []
    const media = links(path)
    let title = ''
    const shapes = (tree: Node): string => inner(tree).map((shape): string => {
      switch (shape.name) {
        case 'p:sp': {
          const place = all(shape, 'p:ph')[0]
          const paragraphs = all(shape, 'a:p')
          const type = place?.attributes.type
          if (type === 'title' || type === 'ctrTitle') {
            title = paragraphs.map((one) => line(one, true)).filter((words) => words.trim()).join(' ')
            return ''
          }
          if (['dt', 'ftr', 'sldNum'].includes(type ?? '')) return ''
          if (place && type !== 'subTitle' && paragraphs.filter((one) => line(one).trim()).length > 1) return points(paragraphs)
          return paragraphs.map((one) => line(one)).filter((words) => words.trim()).map((words) => `<p>${words}</p>`).join('')
        }
        case 'p:pic': {
          const at = media.get(all(shape, 'a:blip')[0]?.attributes['r:embed'])
          return at ? `<p>${picture(at, files[at], all(shape, 'p:cNvPr')[0]?.attributes.descr)}</p>` : ''
        }
        case 'p:graphicFrame': return all(shape, 'a:tbl').map((table) => `<table>${all(table, 'a:tr').map((row, r) => `<tr>${all(row, 'a:tc').map((cell) => `<${r ? 'td' : 'th'}>${all(cell, 'a:p').map((one) => line(one)).join('<br>')}</${r ? 'td' : 'th'}>`).join('')}</tr>`).join('')}</table>`).join('')
        case 'p:grpSp': return shapes(shape)
        default: return ''
      }
    }).join('\n')
    const body = shapes(all(slide, 'p:spTree')[0] ?? slide)
    return title || body.trim() ? [`${title && `<h1>${title}</h1>`}\n${body}`] : []
  }).join('\n<hr>\n')
}

export function readFb2(bytes: Uint8Array): string {
  const book = readXml(decodeXml(bytes))
  const pictures = new Map(all(book, 'binary').map((one) => [one.attributes.id, `data:${one.attributes['content-type'] ?? 'image/jpeg'};base64,${textOf(one).replace(/\s+/g, '')}`]))
  const TAGS: Record<string, string> = { p: 'p', v: 'p', subtitle: 'h3', 'text-author': 'p', emphasis: 'em', strong: 'strong', strikethrough: 'del', code: 'code', cite: 'blockquote', epigraph: 'blockquote', table: 'table', tr: 'tr', th: 'th', td: 'td', sub: 'sub', sup: 'sup' }
  const turn = (node: Node, depth: number): string => node.children.map((one): string => {
    if (typeof one === 'string') return escape(one)
    const link = Object.entries(one.attributes).find(([key]) => /(^|:)href$/.test(key))?.[1] ?? ''
    switch (one.name) {
      case 'section': return turn(one, depth + 1)
      case 'title': return `<h${Math.min(6, depth)}>${inner(one).map((part) => turn(part, depth).trim()).filter(Boolean).join('<br>')}</h${Math.min(6, depth)}>`
      case 'empty-line': return ''
      case 'image': return pictures.has(link.slice(1)) ? `<img src="${pictures.get(link.slice(1))}" alt="">` : ''
      case 'a': return link.startsWith('#') ? turn(one, depth) : `<a href="${escape(link)}">${turn(one, depth)}</a>`
      default: return TAGS[one.name] ? `<${TAGS[one.name]}>${turn(one, depth)}</${TAGS[one.name]}>` : turn(one, depth)
    }
  }).join('')
  const name = all(book, 'book-title')[0]
  // The main text comes first, then notes.
  const bodies = inner(book).filter((one) => one.name === 'body')
  if (!bodies.length) throw new Error('No text in the book')
  const words = bodies.map((body) => turn(body, 1)).join('\n')
  return /^\s*<h1>/.test(words) || !name ? words : `<h1>${escape(textOf(name))}</h1>\n${words}`
}
