import { XMLParser } from 'fast-xml-parser'

/** An element with everything in it, in order. */
export type Node = { name: string; attributes: Record<string, string>; children: (Node | string)[] }

const NAMED: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: '\'', nbsp: '\u00a0' }
const decode = (text: string) =>
  text.replace(/&(#x[\da-f]+|#\d+|\w+);/gi, (whole, code: string) => {
    if (code[0] !== '#') return NAMED[code] ?? whole
    const number = /^#x/i.test(code) ? parseInt(code.slice(2), 16) : +code.slice(1)
    return number > 0 && number <= 0x10ffff ? String.fromCodePoint(number) : ''
  })

type Raw = Record<string, unknown>

/** The parser can count words like &amp; against a limit, so they are left to the lines above. */
const parser = new XMLParser({ preserveOrder: true, ignoreAttributes: false, attributeNamePrefix: '', trimValues: false, parseTagValue: false, parseAttributeValue: false, processEntities: false, ignoreDeclaration: true, ignorePiTags: true })

/** XML names its own letters, and older books are often not UTF-8. */
export function decodeXml(bytes: Uint8Array) {
  const named = /^<\?xml[^>]*encoding=["']([\w-]+)/.exec(new TextDecoder('latin1').decode(bytes.subarray(0, 200)))?.[1]
  const marked = bytes[0] === 0xff && bytes[1] === 0xfe ? 'utf-16le' : bytes[0] === 0xfe && bytes[1] === 0xff ? 'utf-16be' : undefined
  return new TextDecoder(marked ?? named ?? 'utf-8').decode(bytes)
}

export function readXml(text: string): Node {
  const turn = (raw: Raw): Node | string => {
    if ('#text' in raw) return decode(String(raw['#text']))
    const name = Object.keys(raw).find((key) => key !== ':@')!
    const attributes = Object.fromEntries(Object.entries((raw[':@'] as Raw) ?? {}).map(([key, value]) => [key, decode(String(value))]))
    return { name, attributes, children: (raw[name] as Raw[]).map(turn) }
  }
  const root = (parser.parse(text.replace(/^\uFEFF/, '')) as Raw[]).map(turn).find((node) => typeof node !== 'string')
  if (!root) throw new Error('No XML in the file')
  return root as Node
}

export const inner = (node: Node) => node.children.filter((child): child is Node => typeof child !== 'string')
export const child = (node: Node | undefined, name: string) => node && inner(node).find((one) => one.name === name)
export const textOf = (node: Node): string => node.children.map((one) => (typeof one === 'string' ? one : textOf(one))).join('')

/** Every element of a name, however deep. */
export function all(node: Node, name: string): Node[] {
  return inner(node).flatMap((one) => [...(one.name === name ? [one] : []), ...all(one, name)])
}
