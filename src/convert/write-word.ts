import {
  AlignmentType, BorderStyle, Document, ExternalHyperlink, HeadingLevel, ImageRun, LevelFormat, Packer, Paragraph, ShadingType, Table, TableCell, TableRow,
  TextRun, WidthType, type IParagraphOptions, type IRunOptions, type ParagraphChild,
} from 'docx'
import type { PhrasingContent, Root, RootContent } from 'mdast'
import type { Picture } from './pictures'

const HEADINGS = [HeadingLevel.HEADING_1, HeadingLevel.HEADING_2, HeadingLevel.HEADING_3, HeadingLevel.HEADING_4, HeadingLevel.HEADING_5, HeadingLevel.HEADING_6]
/** The widest a picture may be, in pixels. */
const ROOM = 600

type Look = { -readonly [K in keyof IRunOptions]: IRunOptions[K] }
type Around = Partial<IParagraphOptions>

export async function writeWord(tree: Root, pictures: Map<string, Picture>, title: string): Promise<Blob> {
  // Each list counts from its own start, so each needs numbering of its own.
  const starts: number[] = []

  function inline(nodes: PhrasingContent[], look: Look = {}): ParagraphChild[] {
    return nodes.flatMap((node): ParagraphChild[] => {
      switch (node.type) {
        case 'text': return [new TextRun({ ...look, text: node.value })]
        case 'break': return [new TextRun({ break: 1 })]
        case 'strong': return inline(node.children, { ...look, bold: true })
        case 'emphasis': return inline(node.children, { ...look, italics: true })
        case 'delete': return inline(node.children, { ...look, strike: true })
        case 'inlineCode': return [new TextRun({ ...look, text: node.value, font: 'Consolas' })]
        case 'link': return /^(https?|mailto|tel):/i.test(node.url) ? [new ExternalHyperlink({ link: node.url, children: inline(node.children, { ...look, style: 'Hyperlink' }) })] : inline(node.children, look)
        case 'image': {
          const picture = pictures.get(node.url)
          if (!picture) return []
          const scale = Math.min(1, ROOM / picture.width)
          return [new ImageRun({ type: picture.type, data: picture.data, transformation: { width: Math.round(picture.width * scale), height: Math.round(picture.height * scale) }, altText: { name: node.alt || 'Picture', description: node.alt ?? '', title: '' } })]
        }
        default: return []
      }
    })
  }

  function blocks(nodes: RootContent[], around: Around = {}, depth = 0): (Paragraph | Table)[] {
    return nodes.flatMap((node): (Paragraph | Table)[] => {
      switch (node.type) {
        case 'heading': return [new Paragraph({ ...around, heading: HEADINGS[node.depth - 1], children: inline(node.children) })]
        case 'paragraph': return [new Paragraph({ spacing: { after: 140 }, ...around, children: inline(node.children) })]
        case 'code': return node.value.split('\n').map((line) => new Paragraph({ ...around, spacing: { after: 0 }, shading: { type: ShadingType.CLEAR, fill: 'F0F0F0' }, children: [new TextRun({ text: line, font: 'Consolas', size: 19 })] }))
        case 'blockquote': return blocks(node.children, { ...around, indent: { left: 480 * (depth + 1) }, border: { left: { style: BorderStyle.SINGLE, size: 12, space: 10, color: 'AAAAAA' } } }, depth + 1)
        case 'thematicBreak': return [new Paragraph({ border: { bottom: { style: BorderStyle.SINGLE, size: 6, space: 1, color: '999999' } } })]
        case 'list': {
          const level = Math.min(8, depth)
          const reference = node.ordered ? `list${starts.push(node.start ?? 1) - 1}` : 'dots'
          return node.children.flatMap((item) => item.children.flatMap((child, i) => {
            if (child.type === 'list') return blocks([child], {}, depth + 1)
            // Only the first line of an item has its mark. The rest lines up below.
            if (i || child.type !== 'paragraph') return blocks([child], { indent: { left: 720 * (level + 1) } }, depth + 1)
            const box = typeof item.checked === 'boolean' ? [new TextRun(item.checked ? '☑ ' : '☐ ')] : []
            return [new Paragraph({ spacing: { after: 60 }, numbering: { reference, level }, children: [...box, ...inline(child.children)] })]
          }))
        }
        case 'table': {
          const columns = Math.max(...node.children.map((row) => row.children.length))
          const align = { left: AlignmentType.LEFT, center: AlignmentType.CENTER, right: AlignmentType.RIGHT }
          return [
            new Table({
              width: { size: 100, type: WidthType.PERCENTAGE },
              rows: node.children.map((row, r) => new TableRow({
                tableHeader: r === 0,
                children: Array.from({ length: columns }, (_, c) => new TableCell({
                  margins: { top: 60, bottom: 60, left: 100, right: 100 },
                  children: [new Paragraph({ alignment: align[node.align?.[c] ?? 'left'], children: inline(row.children[c]?.children ?? [], r ? {} : { bold: true }) })],
                })),
              })),
            }),
            // Word joins two tables that touch.
            new Paragraph({}),
          ]
        }
        default: return 'children' in node ? blocks(node.children as RootContent[], around, depth) : []
      }
    })
  }

  const children = blocks(tree.children)
  const indented = (level: number) => ({ paragraph: { indent: { left: 720 * (level + 1), hanging: 360 } } })
  const levels = Array.from({ length: 9 }, (_, level) => level)
  return Packer.toBlob(new Document({
    title,
    numbering: {
      config: [
        { reference: 'dots', levels: levels.map((level) => ({ level, format: LevelFormat.BULLET, text: ['•', '◦', '▪'][level % 3], alignment: AlignmentType.LEFT, style: indented(level) })) },
        ...starts.map((start, i) => ({
          reference: `list${i}`,
          levels: levels.map((level) => ({ level, start, format: LevelFormat.DECIMAL, text: `%${level + 1}.`, alignment: AlignmentType.LEFT, style: indented(level) })),
        })),
      ],
    },
    sections: [{ children }],
  }))
}
