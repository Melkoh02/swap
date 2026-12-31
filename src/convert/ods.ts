import { strFromU8, unzipSync } from 'fflate'
import { all, inner, readXml, textOf, type Node } from './xml'
import { LOCKED_DOCUMENT, Problem } from './types'

/** A sheet can say that its last empty row is there a million times. */
const MOST = 1000

export function readOds(bytes: Uint8Array) {
  const files = unzipSync(bytes, { filter: ({ name }) => name === 'content.xml' || name === 'META-INF/manifest.xml' })
  if (/encryption-data/.test(strFromU8(files['META-INF/manifest.xml'] ?? new Uint8Array()))) throw new Problem(LOCKED_DOCUMENT)
  return all(readXml(strFromU8(files['content.xml'])), 'table:table').map((table) => {
    const rows: (string | number | boolean | null)[][] = []
    for (const row of rowsIn(table, 'table:table-row')) {
      const cells: (string | number | boolean | null)[] = []
      for (const cell of inner(row).filter(({ name }) => /^table:(covered-)?table-cell$/.test(name))) {
        const value = valueOf(cell)
        const times = +(cell.attributes['table:number-columns-repeated'] ?? 1)
        for (let i = 0; i < Math.min(times, value === null ? MOST : times); i++) cells.push(value)
      }
      while (cells.length && cells.at(-1) === null) cells.pop()
      const times = +(row.attributes['table:number-rows-repeated'] ?? 1)
      for (let i = 0; i < Math.min(times, cells.length ? times : MOST); i++) rows.push([...cells])
    }
    while (rows.length && !rows.at(-1)!.length) rows.pop()
    return { name: table.attributes['table:name'] ?? 'Sheet', rows }
  }).filter(({ rows }) => rows.length)
}

/** Rows can be in groups, for a heading or to fold them. */
export const rowsIn = (table: Node, name: string): Node[] => inner(table).flatMap((one) => (one.name === name ? [one] : /^table:table-(header-rows|row-group|rows)$/.test(one.name) ? rowsIn(one, name) : []))

function valueOf(cell: Node) {
  const { attributes } = cell
  switch (attributes['office:value-type']) {
    case 'float': case 'currency': case 'percentage': return Number(attributes['office:value'])
    case 'boolean': return attributes['office:boolean-value'] === 'true'
    case 'date': return attributes['office:date-value']
    default: return inner(cell).filter(({ name }) => name === 'text:p').map(spaced).join('\n') || null
  }
}

/** More than one space in a row is written as an element. */
const spaced = (node: Node): string => textOf({ ...node, children: node.children.map((one) => (typeof one === 'string' ? one : one.name === 'text:s' ? ' '.repeat(Math.min(100, +(one.attributes['text:c'] ?? 1))) : one.name === 'text:line-break' ? '\n' : spaced(one))) })
