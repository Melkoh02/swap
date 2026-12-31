import { PDFDocument } from 'pdf-lib'
import { describe, expect, it } from 'vitest'
import { joinPdfs, zip } from '../download'
import { packWoff, unpackWoff } from './font'
import { rename } from './formats'
import { cleanPath, tarEntry } from './tar'

describe('archives', () => {
  it('keeps every file inside the folder it is unpacked in', () => {
    expect(['../../a', '/etc/b', 'C:\\x\\c', './d//e/', '..'].map(cleanPath)).toEqual(['a', 'etc/b', 'x/c', 'd/e', ''])
  })
  it('names them without a second ending', () => {
    expect(rename('site.tar.gz', 'zip')).toBe('site.zip')
    expect(rename('site.7z', 'tgz')).toBe('site.tgz')
  })
  it('writes tar in whole blocks, with room for long names', () => {
    const entry = { folder: false, data: new Uint8Array(3), date: new Date(1614834368000) }
    const size = (path: string) => tarEntry({ ...entry, path }).reduce((sum, part) => sum + part.length, 0)
    expect(size('a.txt')).toBe(1024)
    expect(size('日本.txt')).toBe(2048)
    const text = new TextDecoder().decode(tarEntry({ ...entry, path: 'x'.repeat(120) })[1])
    expect(text).toBe(`130 path=${'x'.repeat(120)}\n`)
    expect(text.length).toBe(130)
  })
  it('says the same about a file in both places of a zip', async () => {
    const bytes = new Uint8Array(await (await zip([new File(['hi'], 'a.txt')])).arrayBuffer())
    const view = new DataView(bytes.buffer)
    const list = view.getUint32(bytes.length - 6, true)
    expect(view.getUint16(list + 8, true)).toBe(view.getUint16(6, true))
  })
})

describe('fonts', () => {
  it('gets the same font back from WOFF', () => {
    const tables = [new Uint8Array(500).fill(7), new Uint8Array([1, 2, 3, 4])]
    const font = new Uint8Array(12 + 32 + 504)
    const view = new DataView(font.buffer)
    view.setUint32(0, 0x00010000)
    // Two tables: how many, and three numbers that follow from it.
    ;[2, 32, 1, 0].forEach((value, i) => view.setUint16(4 + i * 2, value))
    ;[0x61616161, 11, 44, 500, 0x62626262, 22, 544, 4].forEach((value, i) => view.setUint32(12 + i * 4, value))
    font.set(tables[0], 44)
    font.set(tables[1], 544)
    const woff = packWoff(font)
    expect(woff.length).toBeLessThan(font.length)
    expect(unpackWoff(woff)).toEqual(font)
  })
})

it('joins PDFs in the order they are given', async () => {
  const make = async (...widths: number[]) => {
    const pdf = await PDFDocument.create()
    widths.forEach((width) => pdf.addPage([width, 100]))
    return new File([await pdf.save() as Uint8Array<ArrayBuffer>], 'a.pdf')
  }
  const joined = await joinPdfs([await make(10, 20), await make(30)], 'all.pdf')
  const pages = (await PDFDocument.load(await joined!.arrayBuffer())).getPages()
  expect(pages.map((page) => page.getWidth())).toEqual([10, 20, 30])
})
