import { unzipSync } from 'fflate'
import { describe, expect, it } from 'vitest'
import { uniqueNames, zip } from '../download'
import { sizeText } from '../ui/size'
import { detect, FORMATS, formatOf, rename, targetsFor, type FormatId } from './formats'
import { readCues, writeCues } from './subtitles'
import { fromText, readData, toSheets, toTree, writeRows, writeTree } from './table'
import { readText } from './text'

const convert = (text: string, from: FormatId, to: FormatId) => {
  const data = readData(text, from)
  return to === 'csv' || to === 'tsv' ? writeRows(toSheets(data)[0].rows, to) : writeTree(toTree(data), to)
}

describe('formats', () => {
  it('knows a file by its ending, then by its type', () => {
    expect(detect('IMG_1.HEIC')).toBe('heic')
    expect(detect('a.b.jpeg')).toBe('jpg')
    expect(detect('photo', 'image/png')).toBe('png')
    expect(detect('talk', 'audio/mpeg')).toBe('mp3')
    expect(detect('notes.docx')).toBe('docx')
    expect(detect('scan', 'application/pdf')).toBe('pdf')
    expect(detect('setup.exe')).toBeNull()
  })
  it('uses each ending once', () => {
    const ends = Object.values(FORMATS).flatMap((format) => format.ends)
    expect(new Set(ends).size).toBe(ends.length)
  })
  it('never offers a format it can only open, and explains the others', () => {
    for (const kind of ['image', 'video', 'audio', 'document', 'pdf', 'table', 'subtitles'] as const) {
      for (const id of targetsFor(kind, ['gif']).flat()) {
        expect(formatOf(id).readOnly).toBeUndefined()
        expect(formatOf(id).about).toBeTruthy()
      }
    }
  })
  it('makes videos only from pictures that can move', () => {
    expect(targetsFor('image', ['gif', 'webp']).flat()).toContain('mp4')
    expect(targetsFor('image', ['gif', 'jpg']).flat()).not.toContain('mp4')
  })
  it('names what comes out', () => {
    expect(rename('My photo.v2.heic', 'jpg')).toBe('My photo.v2.jpg')
    expect(rename('.heic', 'jpg', 2)).toBe('file-2.jpg')
  })
})

describe('tables', () => {
  it('leaves codes, long numbers and phone numbers alone', () => {
    expect(['7', '-1.5', '007', '+34', '1e5', '12345678901234567890', '1.50', '', 'true'].map(fromText)).toEqual([7, -1.5, '007', '+34', '1e5', '12345678901234567890', '1.50', '', true])
  })
  it('turns rows into named fields and back', () => {
    const csv = 'id,name,note\r\n007,"Ana, María","a ""b"""\r\n2,"two\nlines",\r\n'
    const json = convert(csv, 'csv', 'json')
    expect(JSON.parse(json)).toEqual([{ id: '007', name: 'Ana, María', note: 'a "b"' }, { id: 2, name: 'two\nlines', note: '' }])
    expect(convert(json, 'json', 'csv')).toBe(csv)
  })
  it('keeps every column when names repeat or are missing', () => {
    expect(JSON.parse(convert('a,a,\n1,2,3,4', 'csv', 'json'))).toEqual([{ a: 1, a_2: 2, column3: 3, column4: 4 }])
  })
  it('finds the separator of a European CSV', () => {
    expect(convert('name;price\nx;3,50', 'csv', 'tsv')).toBe('name\tprice\r\nx\t3,50\r\n')
  })
  it('finds the rows inside a wrapper and flattens fields', () => {
    expect(convert('{"people":[{"name":"Ana","at":{"city":"X"},"tags":[1,2]},{"name":"Ben"}]}', 'json', 'csv')).toBe('name,at.city,tags\r\nAna,X,"[1,2]"\r\nBen,,\r\n')
  })
  it('keeps the digits of long numbers', () => {
    expect(convert('[{"id":12345678901234567890}]', 'json', 'csv')).toBe('id\r\n12345678901234567890\r\n')
    expect(convert('id: 12345678901234567890\nn: 5', 'yaml', 'json')).toBe('{\n  "id": "12345678901234567890",\n  "n": 5\n}\n')
  })
  it('takes XML apart and puts it together', () => {
    const xml = '<?xml version="1.0" encoding="UTF-8"?>\n<root>\n  <item id="1">\n    <t>One &amp; two</t>\n  </item>\n  <item id="2">\n    <t>Three</t>\n  </item>\n</root>\n'
    expect(convert(xml, 'xml', 'csv')).toBe('t,@id\r\nOne & two,1\r\nThree,2\r\n')
    expect(convert(convert(xml, 'xml', 'json'), 'json', 'xml').trim()).toBe(xml.trim())
  })
  it('writes XML that can be read, whatever the names were', () => {
    const xml = convert('first name,2nd,a/b\n<x>,,1', 'csv', 'xml')
    expect(xml).toContain('<first_name>&lt;x&gt;</first_name>')
    expect(JSON.parse(convert(xml, 'xml', 'json'))).toEqual({ data: { row: { first_name: '<x>', _2nd: '', a_b: 1 } } })
  })
  it('says where a mistake is', () => {
    expect(() => readData('{"a": 1,}', 'json')).toThrow(/valid JSON/)
    expect(() => readData('<a><b></a>', 'xml')).toThrow(/valid XML/)
    expect(() => readData('a: [1', 'yaml')).toThrow(/valid YAML/)
    expect(() => readData('  ', 'csv')).toThrow(/empty/)
  })
  it('reads old encodings', async () => {
    expect(await readText(new Blob([new Uint8Array([0x43, 0x61, 0x66, 0xe9])]))).toBe('Café')
    expect(await readText(new Blob([new Uint8Array([0xff, 0xfe, 0x41, 0])]))).toBe('A')
  })
})

describe('subtitles', () => {
  const srt = '1\n00:00:01,000 --> 00:00:02,500\n<i>Hi</i> & bye\nsecond\n\n2\n01:00:00,000 --> 01:00:01,000\nEnd\n'
  it('survives every format', () => {
    for (const to of ['vtt', 'ass'] as const) expect(writeCues(readCues(writeCues(readCues(srt, 'srt'), to), to), 'srt')).toBe(srt)
  })
  it('writes VTT', () => {
    expect(writeCues(readCues(srt, 'srt'), 'vtt')).toBe('WEBVTT\n\n00:00:01.000 --> 00:00:02.500\n<i>Hi</i> &amp; bye\nsecond\n\n01:00:00.000 --> 01:00:01.000\nEnd\n')
  })
  it('reads VTT with settings, names, notes and short times', () => {
    const vtt = 'WEBVTT - x\n\nNOTE hi\n\nintro\n01:02.500 --> 01:03.000 align:start\n<v Ana>Hello <c.red>you</c>\n'
    expect(readCues(vtt, 'vtt')).toEqual([{ start: 62.5, end: 63, text: 'Hello you' }])
  })
  it('reads styled ASS', () => {
    const ass = '[Events]\nFormat: Layer, Start, End, Style, Text\nDialogue: 0,0:00:01.50,0:00:02.00,Main,{\\an8\\i1}Hi, {\\b1}you{\\i0} there\\Nnow\nDialogue: 0,0:00:01.50,0:00:02.00,Main,{\\p1}m 0 0 l 1 1'
    expect(readCues(ass, 'ass')).toEqual([{ start: 1.5, end: 2, text: '<i>Hi, <b>you</b></i><b> there\nnow</b>' }])
  })
})

describe('download', () => {
  it('gives files with the same name different ones', () => {
    expect(uniqueNames(['a.jpg', 'A.jpg', 'a.jpg', 'none', 'none'])).toEqual(['a.jpg', 'A (2).jpg', 'a (3).jpg', 'none', 'none (2)'])
  })
  it('puts everything in the zip', async () => {
    const blob = await zip([new File(['one'], 'a.txt'), new File(['two'], 'a.txt'), new File([], 'empty.txt')])
    const files = unzipSync(new Uint8Array(await blob.arrayBuffer()))
    expect(Object.entries(files).map(([name, data]) => [name, new TextDecoder().decode(data)])).toEqual([['a.txt', 'one'], ['a (2).txt', 'two'], ['empty.txt', '']])
  })
  it('writes sizes', () => {
    expect([999, 1500, 25_400, 3_460_000, 250e6, 2.5e9].map(sizeText)).toEqual(['999 B', '2 KB', '25 KB', '3.5 MB', '250 MB', '2.5 GB'])
  })
})
