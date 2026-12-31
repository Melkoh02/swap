import type { Nodes, Root, RootContent } from 'mdast'

/** The words of a piece of text, without its marks. */
export function words(node: Nodes): string {
  if (node.type === 'break') return '\n'
  if (node.type === 'image') return node.alt ?? ''
  if ('value' in node) return node.type === 'html' ? '' : node.value
  return 'children' in node ? node.children.map(words).join('') : ''
}

const indent = (text: string, first: string) => text.split('\n').map((line, i) => (i ? ' '.repeat(first.length) : first) + line).join('\n')

function block(node: RootContent): string {
  switch (node.type) {
    case 'list': return node.children.map((item, i) => {
      const mark = item.checked === true ? '☑ ' : item.checked === false ? '☐ ' : node.ordered ? `${(node.start ?? 1) + i}. ` : '- '
      return indent(item.children.map(block).filter(Boolean).join('\n'), mark)
    }).join('\n')
    case 'blockquote': return indent(node.children.map(block).join('\n\n'), '  ')
    case 'table': return node.children.map((row) => row.children.map((cell) => words(cell).replace(/\s+/g, ' ')).join('\t')).join('\n')
    case 'thematicBreak': return '* * *'
    default: return words(node)
  }
}

export const writePlain = (tree: Root) => `${tree.children.map(block).filter((text) => text.trim()).join('\n\n')}\n`
