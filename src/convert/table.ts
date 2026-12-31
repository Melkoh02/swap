import { XMLBuilder, XMLParser, XMLValidator } from 'fast-xml-parser'
import Papa from 'papaparse'
import type { CellObject } from 'write-excel-file/universal'
import * as TOML from 'smol-toml'
import YAML from 'yaml'
import { formatOf, rename, type FormatId } from './formats'
import { readText } from './text'
import { Problem, type Job, type Result } from './types'

type Cell = string | number | boolean | null
type Row = Cell[]
type Sheet = { name: string; rows: Row[] }
type Tree = Cell | Tree[] | { [key: string]: Tree }
type Fields = { [key: string]: Tree }

/** Spreadsheets hold rows. JSON, YAML and XML hold a tree, which may or may not be a list of rows. */
export type Data = { sheets: Sheet[] } | { tree: Tree }

export async function convertTable({ file, from, to }: Job): Promise<Result> {
  const data = from === 'xlsx' ? { sheets: await readExcel(file) } : from === 'ods' ? { sheets: await readOpen(file) } : readData(await readText(file), from)
  const save = (content: BlobPart, number?: number) => new File([content], rename(file.name, to, number), { type: formatOf(to).mime })
  if (to === 'xlsx') return { files: [save(await writeExcel(toSheets(data)))] }
  if (to === 'csv' || to === 'tsv') {
    const sheets = toSheets(data)
    return {
      files: sheets.map((sheet, i) => save(writeRows(sheet.rows, to), sheets.length > 1 ? i + 1 : undefined)),
      note: sheets.length > 1 ? `One file for each of its ${sheets.length} sheets` : undefined,
    }
  }
  return { files: [save(writeTree(toTree(data), to))] }
}

export function readData(text: string, from: FormatId): Data {
  const clean = text.replace(/^\uFEFF/, '')
  if (!clean.trim()) throw new Problem('This file is empty.')
  switch (from) {
    case 'csv':
    case 'tsv': {
      const { data } = Papa.parse<string[]>(clean, { delimiter: from === 'tsv' ? '\t' : '', skipEmptyLines: 'greedy' })
      return { sheets: [{ name: 'Sheet1', rows: data.map((row) => row.map(fromText)) }] }
    }
    case 'json': return { tree: attempt(() => JSON.parse(clean, keepDigits) as Tree, 'JSON') }
    case 'jsonl': return {
      tree: clean.split('\n').flatMap((line, i) => (line.trim() ? [attempt(() => JSON.parse(line, keepDigits) as Tree, `JSON on line ${i + 1}`)] : [])),
    }
    case 'toml': return { tree: attempt(() => smallNumbers(TOML.parse(clean, { integersAsBigInt: true })), 'TOML') }
    case 'yaml': return {
      tree: attempt(() => {
        const documents = YAML.parseAllDocuments(clean, { intAsBigInt: true })
        const trees = [...documents].map((document) => {
          if (document.errors.length) throw document.errors[0]
          return smallNumbers(document.toJS())
        })
        return trees.length === 1 ? trees[0] : trees
      }, 'YAML'),
    }
    default: return {
      tree: attempt(() => {
        const valid = XMLValidator.validate(clean)
        if (valid !== true) throw new Error(`${valid.err.msg} Line ${valid.err.line}.`)
        const parser = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: '@', parseTagValue: false, parseAttributeValue: false, ignoreDeclaration: true, ignorePiTags: true })
        return typed(parser.parse(clean) as Tree)
      }, 'XML'),
    }
  }
}

function attempt<T>(read: () => T, name: string) {
  try {
    return read()
  } catch (error) {
    // These say where the mistake is, which is what one needs to fix it.
    throw new Problem(`This isn’t valid ${name}: ${String(error instanceof Error ? error.message : error).split('\n')[0]}`)
  }
}

/** A number too long for JavaScript stays as text, or its last digits would change. */
function keepDigits(_: string, value: unknown, context?: { source?: string }) {
  return typeof value === 'number' && Number.isInteger(value) && !Number.isSafeInteger(value) ? (context?.source ?? value) : value
}

function smallNumbers(value: unknown): Tree {
  if (typeof value === 'bigint') return Number.isSafeInteger(Number(value)) ? Number(value) : String(value)
  if (Array.isArray(value)) return value.map(smallNumbers)
  if (value instanceof Date) return value.toISOString()
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([key, inner]) => [key, smallNumbers(inner)]))
  return (value ?? null) as Cell
}

/** Text that is plainly a number or a yes or no. Codes such as 007 or +34 stay as they are. */
export function fromText(text: string): Cell {
  if (text === 'true' || text === 'false') return text === 'true'
  return /^-?(0|[1-9]\d*)(\.\d+)?$/.test(text) && String(Number(text)) === text ? Number(text) : text
}

function typed(tree: Tree): Tree {
  if (typeof tree === 'string') return fromText(tree)
  if (Array.isArray(tree)) return tree.map(typed)
  if (tree && typeof tree === 'object') return Object.fromEntries(Object.entries(tree).map(([key, value]) => [key, typed(value)]))
  return tree
}

const isFields = (tree: Tree | undefined): tree is Fields => !!tree && typeof tree === 'object' && !Array.isArray(tree)

export function toTree(data: Data): Tree {
  if ('tree' in data) return data.tree
  const sheets = data.sheets.map(({ rows }) => {
    const [head = [], ...body] = rows
    const names = unique(Array.from({ length: Math.max(0, ...rows.map((row) => row.length)) }, (_, i) => String(head[i] ?? '').trim() || `column${i + 1}`))
    return body.map((row) => Object.fromEntries(names.map((name, i) => [name, row[i] ?? null])))
  })
  return sheets.length === 1 ? sheets[0] : Object.fromEntries(data.sheets.map(({ name }, i) => [name, sheets[i]]))
}

function unique(names: string[]) {
  const used = new Set<string>()
  return names.map((name) => {
    let free = name
    for (let n = 2; used.has(free); n++) free = `${name}_${n}`
    used.add(free)
    return free
  })
}

export function toSheets(data: Data): Sheet[] {
  if ('sheets' in data) return data.sheets
  const { tree } = data
  // Several lists side by side, as a workbook becomes when it is saved as JSON.
  if (isFields(tree)) {
    const lists = Object.entries(tree)
    if (lists.length > 1 && lists.every(([, list]) => Array.isArray(list) && list.length && list.every(isFields))) {
      return lists.map(([name, list]) => ({ name, rows: toRows(list as Tree[]) }))
    }
  }
  return [{ name: 'Sheet1', rows: toRows(findList(tree)) }]
}

/** The rows inside wrappers such as { "people": { "person": [ … ] } }. */
function findList(tree: Tree): Tree[] {
  if (Array.isArray(tree)) return tree
  if (!isFields(tree)) return [tree]
  const inner = Object.entries(tree).filter(([key]) => !key.startsWith('@')).map(([, value]) => value)
  return inner.length === 1 && typeof inner[0] === 'object' && inner[0] ? findList(inner[0]) : [tree]
}

function toRows(list: Tree[]): Row[] {
  if (list.length && list.every(Array.isArray)) return (list as Tree[][]).map((row) => row.map(toCell))
  const flat = list.map((item) => (isFields(item) ? flatten(item) : { value: toCell(item) }))
  const names = [...new Set(flat.flatMap((item) => Object.keys(item)))]
  return [names, ...flat.map((item) => names.map((name) => (Object.hasOwn(item, name) ? item[name] : null)))]
}

const toCell = (tree: Tree): Cell => (tree && typeof tree === 'object' ? JSON.stringify(tree) : tree)

/** Fields inside fields get a name such as address.city. */
function flatten(item: Fields, before = ''): Record<string, Cell> {
  return Object.fromEntries(
    Object.entries(item).flatMap(([key, value]) => (isFields(value) && Object.keys(value).length ? Object.entries(flatten(value, `${before}${key}.`)) : [[before + key, toCell(value)]])),
  )
}

export const writeRows = (rows: Row[], to: FormatId) => `${Papa.unparse(rows, { delimiter: to === 'tsv' ? '\t' : ',', newline: '\r\n' })}\r\n`

export function writeTree(tree: Tree, to: FormatId) {
  if (to === 'json') return `${JSON.stringify(tree, null, 2)}\n`
  if (to === 'yaml') return YAML.stringify(tree, { lineWidth: 0 })
  if (to === 'jsonl') return findList(tree).map((item) => `${JSON.stringify(item)}\n`).join('')
  if (to === 'toml') {
    const full = withoutEmpty(tree)
    // A list has no name here, so it needs one.
    return `${TOML.stringify(isFields(full) ? full : { row: full }).trimEnd()}\n`
  }
  const builder = new XMLBuilder({ ignoreAttributes: false, attributeNamePrefix: '@', format: true, suppressEmptyNode: true, suppressBooleanAttributes: false })
  return `<?xml version="1.0" encoding="UTF-8"?>\n${builder.build(forXml(tree))}`
}

/** TOML has no way to say that something is empty. */
function withoutEmpty(tree: Tree): Tree {
  if (Array.isArray(tree)) return tree.filter((item) => item !== null).map(withoutEmpty)
  if (isFields(tree)) return Object.fromEntries(Object.entries(tree).filter(([, value]) => value !== null).map(([key, value]) => [key, withoutEmpty(value)]))
  return tree
}

/** XML needs one element around everything, and names without spaces. */
function forXml(tree: Tree) {
  const named = nameSafely(tree)
  if (Array.isArray(named)) return { data: { row: named } }
  const root = isFields(named) ? Object.entries(named) : []
  return root.length === 1 && !Array.isArray(root[0][1]) && !/^[@#]/.test(root[0][0]) ? named : { data: named }
}

function nameSafely(tree: Tree): Tree {
  if (Array.isArray(tree)) return tree.map((item) => (Array.isArray(item) ? { item: nameSafely(item) } : nameSafely(item)))
  // It would be written as the word "null".
  if (tree === null) return ''
  if (!isFields(tree)) return tree
  const names = unique(Object.keys(tree).map((key) => {
    if (key === '#text') return key
    const mark = key.startsWith('@') ? '@' : ''
    const name = key.slice(mark.length).trim().replace(/[^\p{L}\p{N}_.:-]+/gu, '_')
    return mark + (/^[\p{L}_]/u.test(name) ? name : `_${name}`)
  }))
  return Object.fromEntries(Object.values(tree).map((value, i) => [names[i], nameSafely(value)]))
}

async function readExcel(file: File): Promise<Sheet[]> {
  const { default: readXlsxFile } = await import('read-excel-file/web-worker')
  const sheets = await readXlsxFile(file, { trim: false })
  const filled = sheets.filter(({ data }) => data.length)
  if (!filled.length) throw new Problem('This spreadsheet is empty.')
  return filled.map(({ sheet, data }) => ({ name: sheet, rows: data.map((row) => row.map((cell) => (cell instanceof Date ? cell.toISOString().replace(/T00:00:00\.000Z$/, '').replace(/\.000Z$/, '') : cell))) }))
}

async function readOpen(file: File): Promise<Sheet[]> {
  const sheets = (await import('./ods')).readOds(new Uint8Array(await file.arrayBuffer()))
  if (!sheets.length) throw new Problem('This spreadsheet is empty.')
  return sheets
}

async function writeExcel(sheets: Sheet[]) {
  const { default: writeXlsxFile } = await import('write-excel-file/universal')
  const names = unique(sheets.map(({ name }) => name.replace(/[\\/?*[\]:]/g, ' ').slice(0, 28).trim() || 'Sheet'))
  return writeXlsxFile(
    sheets.map(({ rows }, i) => ({
      sheet: names[i],
      stickyRowsCount: rows.length > 1 ? 1 : undefined,
      data: rows.map((row, r) => row.map((cell) => (cell === null || cell === '' ? null : ({ value: cell, fontWeight: r === 0 && rows.length > 1 ? 'bold' : undefined } as CellObject)))),
    })),
  ).toBlob()
}
