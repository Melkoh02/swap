import type { Nodes, PhrasingContent, Root, RootContent } from 'mdast'
import pdfMake from 'pdfmake/build/pdfmake'
import vfs from 'pdfmake/build/vfs_fonts'
import type { Content, ContentText, TableCell } from 'pdfmake/interfaces'
import type { Picture } from './pictures'
import { words } from './plain'
import { Problem } from './types'

const ROOM = { width: 475, height: 700 }
const SIZES = [24, 19, 16, 14, 12, 11]

type Look = Omit<ContentText, 'text'>

export async function writePdf(tree: Root, pictures: Map<string, Picture>, title: string): Promise<Blob> {
  // The letters come from Roboto, which would leave these out without a word.
  if (/[\p{sc=Han}\p{sc=Hiragana}\p{sc=Katakana}\p{sc=Hangul}\p{sc=Arabic}\p{sc=Hebrew}\p{sc=Thai}\p{sc=Devanagari}]/u.test(words(tree))) {
    throw new Problem('PDFs made here can’t show this document’s script yet. Convert it to Word or HTML, and print that to PDF.')
  }
  pdfMake.addVirtualFileSystem(vfs)
  pdfMake.addFonts({ Roboto: { normal: 'Roboto-Regular.ttf', bold: 'Roboto-Medium.ttf', italics: 'Roboto-Italic.ttf', bolditalics: 'Roboto-MediumItalic.ttf' } })
  const document = pdfMake.createPdf(
    {
      info: { title }, pageSize: 'A4', pageMargins: 60,
      defaultStyle: { font: 'Roboto', fontSize: 11, lineHeight: 1.3 },
      // A heading at the foot of a page goes along to the next one.
      pageBreakBefore: (node, around) => !!node.headlineLevel && !around.getFollowingNodesOnPage().length,
      content: tree.children.flatMap((node) => block(node, pictures)),
    },
  )
  return document.getBlob()
}

function inline(nodes: PhrasingContent[], look: Look = {}): ContentText[] {
  return nodes.flatMap((node): ContentText[] => {
    switch (node.type) {
      case 'text': return [{ text: node.value, ...look }]
      case 'break': return [{ text: '\n' }]
      case 'strong': return inline(node.children, { ...look, bold: true })
      case 'emphasis': return inline(node.children, { ...look, italics: true })
      case 'delete': return inline(node.children, { ...look, decoration: 'lineThrough' })
      case 'inlineCode': return [{ text: node.value, ...look, background: '#eee' }]
      case 'link': return inline(node.children, /^(https?|mailto|tel):/i.test(node.url) ? { ...look, link: node.url, color: '#1a56b0', decoration: 'underline' } : look)
      default: return []
    }
  })
}

/** Text, with the pictures in it on lines of their own. */
function paragraph(nodes: PhrasingContent[], pictures: Map<string, Picture>, look: Look): Content[] {
  const found: Content[] = []
  const images = (node: Nodes) => {
    if (node.type === 'image') {
      const picture = pictures.get(node.url)
      // 96 of its pixels make an inch, as in a browser.
      const size = picture && Math.min(0.75, ROOM.width / picture.width, ROOM.height / picture.height)
      if (picture && size) found.push({ image: picture.url, width: picture.width * size, margin: [0, 4, 0, 10] })
    } else if ('children' in node) node.children.forEach(images)
  }
  nodes.forEach(images)
  const text = inline(nodes)
  return [...(text.some((part) => String(part.text).trim()) ? [{ text, ...look }] : []), ...found]
}

function block(node: RootContent, pictures: Map<string, Picture>): Content[] {
  const inside = (nodes: RootContent[]) => nodes.flatMap((child) => block(child, pictures))
  switch (node.type) {
    case 'heading': return paragraph(node.children, pictures, { fontSize: SIZES[node.depth - 1], bold: true, lineHeight: 1.15, margin: [0, node.depth < 3 ? 14 : 8, 0, 6], headlineLevel: node.depth })
    case 'paragraph': return paragraph(node.children, pictures, { margin: [0, 0, 0, 8] })
    case 'list': {
      const items = node.children.map((item): Content => ({
        stack: inside(typeof item.checked === 'boolean' && item.children[0]?.type === 'paragraph'
          ? [{ ...item.children[0], children: [{ type: 'text', value: item.checked ? '[x] ' : '[ ] ' }, ...item.children[0].children] }, ...item.children.slice(1)]
          : item.children),
      }))
      const margin: [number, number, number, number] = [0, 0, 0, 4]
      return [node.ordered ? { ol: items, start: node.start ?? 1, margin } : { ul: items, margin }]
    }
    case 'blockquote': return [{ stack: inside(node.children), margin: [18, 0, 0, 4], italics: true, color: '#444' }]
    case 'code': return [{ table: { widths: ['*'], body: [[{ text: node.value, fontSize: 9.5, preserveLeadingSpaces: true, margin: [6, 5, 6, 5] }]] }, layout: { hLineWidth: () => 0, vLineWidth: () => 0, fillColor: () => '#f0f0f0' }, margin: [0, 0, 0, 10] }]
    case 'thematicBreak': return [{ canvas: [{ type: 'line', x1: 0, y1: 0, x2: ROOM.width, y2: 0, lineWidth: 0.7, lineColor: '#999' }], margin: [0, 8, 0, 14] }]
    case 'table': {
      const columns = Math.max(...node.children.map((row) => row.children.length))
      const body = node.children.map((row, r) => Array.from({ length: columns }, (_, c): TableCell => {
        const cell = row.children[c]
        return cell ? { stack: paragraph(cell.children, pictures, r ? {} : { bold: true }), alignment: node.align?.[c] ?? undefined } : ''
      }))
      return [{ table: { headerRows: 1, widths: Array(columns).fill(columns > 4 ? '*' : 'auto'), body }, layout: { hLineColor: () => '#aaa', vLineColor: () => '#aaa', hLineWidth: () => 0.5, vLineWidth: () => 0.5 }, margin: [0, 2, 0, 12] }]
    }
    default: return 'children' in node ? inside(node.children as RootContent[]) : []
  }
}
