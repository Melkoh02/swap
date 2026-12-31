import { strToU8, zipSync } from 'fflate'
import { describe, expect, it } from 'vitest'
import { aiffToWav } from './aiff'
import { readPage, toTree as toWords, writeMarkdown } from './document'
import { packWoff, takeApart, unpackWoff } from './font'
import { nest } from './lists'
import { readFb2, readOdt, readPptx } from './office'
import { readOds } from './ods'
import { readRtf } from './rtf'
import { readCues, writeCues } from './subtitles'
import { readData, toSheets, toTree, writeTree } from './table'

const markdown = (html: string) => writeMarkdown(toWords(readPage(html))).trim()
const pack = (files: Record<string, string>) => zipSync(Object.fromEntries(Object.entries(files).map(([name, text]) => [name, strToU8(text)])))

describe('documents from other programs', () => {
  it('nests lists, also when the kind of list changes', () => {
    expect(nest([{ level: 0, ordered: false, html: 'a' }, { level: 2, ordered: true, html: 'b' }, { level: 0, ordered: true, html: 'c' }]))
      .toBe('<ul><li>a<ol><li>b</li></ol></li></ul><ol><li>c</li></ol>')
  })

  it('reads RTF', () => {
    const rtf = String.raw`{\rtf1\ansi\ansicpg1252{\fonttbl{\f0 Arial;}}{\*\generator Some;}{\info{\title Hidden}}
\pard\outlinelevel0 Title\par
\pard Caf\'e9 {\b bo\u322?d} and {\i slanted}, \u-10179?\u-8704?.\par
{\field{\*\fldinst{HYPERLINK "https://example.com/"}}{\fldrslt{a link}}} after\par
\pard{\listtext\'b7\tab}\ls1 one\par
\pard{\listtext\'b7\tab}\ls1\ilvl1 two\par
\pard\intbl A\cell B\cell\row\pard\intbl 1\cell 2\cell\row\pard End \{x\}\par}`
    const text = markdown(readRtf(strToU8(rtf, true)))
    expect(text).toContain('# Title\n\nCafé **bołd** and *slanted*, 😀.')
    expect(text).toContain('[a link](https://example.com/) after')
    expect(text).toMatch(/- one\n+ {2}- two/)
    expect(text).toMatch(/\| A \| B \|\n\|[ -|]+\|\n\| 1 \| 2 \|\n\nEnd \{x\}$/)
    expect(text).not.toMatch(/Hidden|Arial|Some/)
  })

  it('reads an RTF in Japanese letters of two bytes', () => {
    const bytes = new Uint8Array([...strToU8('{\\rtf1\\ansicpg932 '), 0x93, 0xfa, ...strToU8("\\'96\\'7b\\'95\\'5c\\par}")])
    expect(readRtf(bytes)).toBe('<p>日本表</p>')
  })

  it('reads OpenDocument text', () => {
    const text = markdown(readOdt(pack({
      'content.xml': `<?xml version="1.0"?><office:document-content><office:automatic-styles><style:style style:name="T1"><style:text-properties fo:font-weight="bold"/></style:style><text:list-style style:name="L1"><text:list-level-style-number text:level="1"/></text:list-style></office:automatic-styles><office:body><office:text><text:h text:outline-level="2">Head &amp; more</text:h><text:p>Some <text:span text:style-name="T1">bold</text:span><text:s text:c="1"/>and <text:a xlink:href="https://example.com/">link</text:a></text:p><text:list text:style-name="L1"><text:list-item><text:p>one</text:p></text:list-item><text:list-item><text:p>two</text:p></text:list-item></text:list><table:table><table:table-header-rows><table:table-row><table:table-cell><text:p>A</text:p></table:table-cell></table:table-row></table:table-header-rows><table:table-row><table:table-cell><text:p>1</text:p></table:table-cell></table:table-row></table:table></office:text></office:body></office:document-content>`,
    })))
    expect(text).toMatch(/^## Head & more\n\nSome \*\*bold\*\*\sand \[link\]\(https:\/\/example.com\/\)/)
    expect(text).toMatch(/1\. one\n+2\. two/)
    expect(text).toContain('| A |')
  })

  it('reads the slides of a presentation in their order', () => {
    const slide = (title: string, points: string[]) => `<p:sld><p:cSld><p:spTree><p:sp><p:nvSpPr><p:nvPr><p:ph type="title"/></p:nvPr></p:nvSpPr><p:txBody><a:p><a:r><a:t>${title}</a:t></a:r></a:p></p:txBody></p:sp><p:sp><p:nvSpPr><p:nvPr><p:ph idx="1"/></p:nvPr></p:nvSpPr><p:txBody>${points.map((point, i) => `<a:p><a:pPr lvl="${i}"/><a:r><a:rPr b="1"/><a:t>${point}</a:t></a:r></a:p>`).join('')}</p:txBody></p:sp></p:spTree></p:cSld></p:sld>`
    const text = markdown(readPptx(pack({
      'ppt/presentation.xml': '<p:presentation><p:sldIdLst><p:sldId id="1" r:id="rId9"/><p:sldId id="2" r:id="rId2"/></p:sldIdLst></p:presentation>',
      'ppt/_rels/presentation.xml.rels': '<Relationships><Relationship Id="rId2" Target="slides/slide1.xml"/><Relationship Id="rId9" Target="/ppt/slides/slide2.xml"/></Relationships>',
      'ppt/slides/slide1.xml': slide('Last', ['x', 'y']),
      'ppt/slides/slide2.xml': slide('First', ['one', 'two']),
    })))
    expect(text).toMatch(/^# First\n\n- \*\*one\*\*\n+ {2}- \*\*two\*\*\n\n---\n\n# Last/)
  })

  it('reads a FictionBook in its own letters', () => {
    const start = '<?xml version="1.0" encoding="windows-1251"?><FictionBook><description><title-info><book-title>'
    const book = new Uint8Array([...strToU8(start), 0xcc, 0xe8, 0xf0, ...strToU8('</book-title></title-info></description><body><section><title><p>One</p></title><p>Text <emphasis>here</emphasis></p></section></body></FictionBook>')])
    expect(markdown(readFb2(book))).toBe('# Мир\n\n## One\n\nText *here*')
  })
})

describe('tables from other programs', () => {
  it('reads OpenDocument sheets without their endless empty rows', () => {
    const cell = (value: string) => `<table:table-cell office:value-type="float" office:value="${value}"><text:p>${value},00</text:p></table:table-cell>`
    const sheets = readOds(pack({ 'content.xml': `<x><table:table table:name="Costs"><table:table-row><table:table-cell office:value-type="string"><text:p>a</text:p></table:table-cell><table:table-cell table:number-columns-repeated="2"/>${cell('1.5')}<table:table-cell table:number-columns-repeated="16380"/></table:table-row><table:table-row table:number-rows-repeated="1048575"><table:table-cell table:number-columns-repeated="16384"/></table:table-row></table:table></x>` }))
    expect(sheets).toEqual([{ name: 'Costs', rows: [['a', null, null, 1.5]] }])
  })

  it('reads and writes JSONL and says where a mistake is', () => {
    const tree = toTree(readData('{"a":1}\n\n{"a":2}\n', 'jsonl'))
    expect(tree).toEqual([{ a: 1 }, { a: 2 }])
    expect(writeTree(tree, 'jsonl')).toBe('{"a":1}\n{"a":2}\n')
    expect(() => readData('{"a":1}\n{a}', 'jsonl')).toThrow('line 2')
  })

  it('reads and writes TOML, which has no empty values', () => {
    const tree = toTree(readData('big = 12345678901234567\n[a]\nb = [1, 2]\nday = 2024-01-02\n', 'toml'))
    expect(tree).toEqual({ big: '12345678901234567', a: { b: [1, 2], day: '2024-01-02' } })
    expect(toTree(readData(writeTree([{ a: 1, b: null }, { a: 2.5, b: 'x' }], 'toml'), 'toml'))).toEqual({ row: [{ a: 1 }, { a: 2.5, b: 'x' }] })
    expect(toSheets(readData('[[p]]\nn = 1\n[[p]]\nn = 2', 'toml'))[0].rows).toEqual([['n'], [1], [2]])
  })
})

it('reads the words of a song, which only say when they start', () => {
  const cues = readCues('[ti:Song]\n[offset:+500]\n[00:01.50][00:10.50]Again\n[00:04.50]<00:04.50>Once\n[00:06.50]\n', 'lrc')
  expect(cues).toEqual([{ start: 1, end: 4, text: 'Again' }, { start: 4, end: 6, text: 'Once' }, { start: 10, end: 15, text: 'Again' }])
  expect(writeCues(cues, 'lrc')).toBe('[00:01.00]Again\n[00:04.00]Once\n[00:06.00]\n[00:10.00]Again\n[00:15.00]\n')
  expect(readCues('0:00:01.000,0:00:02.500\nHi\nthere\n\n0:00:03.000,0:00:04.000\nBye', 'sbv')).toEqual([{ start: 1, end: 2.5, text: 'Hi\nthere' }, { start: 3, end: 4, text: 'Bye' }])
  expect(writeCues([{ start: 0, end: 1, text: '<i>Hi</i>\nyou' }], 'txt')).toBe('Hi\nyou\n')
})

it('turns the bytes of an AIFF around', async () => {
  const wav = new DataView(await aiffToWav(new Uint8Array([
    ...strToU8('FORM'), 0, 0, 0, 46, ...strToU8('AIFFCOMM'), 0, 0, 0, 18, 0, 1, 0, 0, 0, 2, 0, 16, 0x40, 0x0e, 0xac, 0x44, 0, 0, 0, 0, 0, 0,
    ...strToU8('SSND'), 0, 0, 0, 12, 0, 0, 0, 0, 0, 0, 0, 0, 0x12, 0x34, 0xff, 0xfe,
  ])).arrayBuffer())
  expect(wav.getUint32(24, true)).toBe(44100)
  expect([wav.getInt16(44, true), wav.getInt16(46, true)]).toEqual([0x1234, -2])
})

it('takes the fonts out of a collection', () => {
  // Two fonts that share their only table.
  const bytes = new Uint8Array(80)
  const view = new DataView(bytes.buffer)
  ;[0x74746366, 0x00010000, 2, 20, 48].forEach((value, i) => view.setUint32(i * 4, value))
  for (const at of [20, 48]) {
    view.setUint32(at, 0x00010000)
    view.setUint16(at + 4, 1)
    ;[0x676c7966, 7, 76, 4].forEach((value, i) => view.setUint32(at + 12 + i * 4, value))
  }
  bytes.set([1, 2, 3, 4], 76)
  const fonts = takeApart(bytes)
  expect(fonts).toHaveLength(2)
  expect(fonts[1].subarray(28)).toEqual(new Uint8Array([1, 2, 3, 4]))
  expect(unpackWoff(packWoff(fonts[0]))).toEqual(fonts[0])
})
