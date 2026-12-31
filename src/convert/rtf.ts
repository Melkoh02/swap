import { escape } from './document'
import { joinRuns, nest, type Point } from './lists'
import { toBase64 } from './pictures'

/** Parts that hold settings, or things that are not in the text itself. */
const SKIPPED = new Set(['fonttbl', 'colortbl', 'stylesheet', 'info', 'header', 'headerl', 'headerr', 'headerf', 'footer', 'footerl', 'footerr', 'footerf', 'nonshppict', 'object', 'filetbl', 'footnote', 'annotation'])
const SIGNS: Record<string, string> = { tab: '\t', emdash: '—', endash: '–', lquote: '‘', rquote: '’', ldblquote: '“', rdblquote: '”', bullet: '•', '~': '\u00a0', _: '-', '-': '' }
/** Names of the letters used by old systems, where they are not windows-1250 and the like. */
const PAGES: Record<string, string> = { 932: 'shift_jis', 936: 'gbk', 949: 'euc-kr', 950: 'big5', 10000: 'macintosh', 65001: 'utf-8' }

type State = {
  skip: boolean; bold: boolean; italic: boolean; strike: boolean; hidden: boolean; unicodeSkip: number
  /** What kind of paragraph this is. */
  level: number; depth: number; inTable: boolean
  into: 'text' | 'field' | 'picture' | 'mark'
  /** The link this text is in, if any. Its address and its words are in groups side by side. */
  field?: { code: string }
}

/** Rich Text Format, as a web page. */
export function readRtf(bytes: Uint8Array): string {
  // Every byte stays one letter here. What they stand for is found out below.
  const text = new TextDecoder('x-user-defined').decode(bytes)
  if (!text.startsWith('{\\rtf')) throw new Error('Not an RTF file')
  const page = /\\ansicpg(\d+)/.exec(text.slice(0, 2000))?.[1] ?? '1252'
  let decoder: TextDecoder
  try {
    decoder = new TextDecoder(PAGES[page] ?? `windows-${page}`)
  } catch {
    decoder = new TextDecoder('windows-1252')
  }

  let state: State = { skip: false, bold: false, italic: false, strike: false, hidden: false, unicodeSkip: 1, level: -1, depth: 0, inTable: false, into: 'text' }
  const stack: State[] = []
  const html: string[] = []
  let line = ''
  let cells: string[] = []
  let table: string[][] = []
  let points: Point[] = []
  /** The bullet or number in front of this paragraph, which makes it part of a list. */
  let mark = ''
  let image = { type: '', hex: '' }
  let waiting: number[] = []
  let half = ''
  let ignore = 0
  /** Right after \*, which stands before parts that not every program knows. */
  let optional = false

  const say = (words: string) => {
    if (!words || state.skip || state.hidden) return
    if (state.into === 'field') state.field!.code += words
    else if (state.into === 'picture') image.hex += words
    else if (state.into === 'mark') mark += words
    else {
      const styled = [state.bold && 'strong', state.italic && 'em', state.strike && 'del'].filter((tag) => !!tag).reduce((within, tag) => `<${tag}>${within}</${tag}>`, escape(words).replace(/\t/g, ' '))
      const link = /HYPERLINK\s+"([^"]+)"/i.exec(state.field?.code ?? '')?.[1]
      line += link ? `<a href="${escape(link)}">${styled}</a>` : styled
    }
  }
  /** Letters of Chinese or Japanese take two bytes, so they are read together. */
  const flush = () => {
    if (!waiting.length) return
    const letters = decoder.decode(new Uint8Array(waiting))
    waiting = []
    say(letters)
  }
  const closeList = () => {
    if (points.length) html.push(nest(points))
    points = []
  }
  const closeTable = () => {
    if (table.length) html.push(`<table>${table.map((row, r) => `<tr>${row.map((cell) => `<${r ? 'td' : 'th'}>${joinRuns(cell)}</${r ? 'td' : 'th'}>`).join('')}</tr>`).join('')}</table>`)
    table = []
  }
  const paragraph = () => {
    if (state.inTable) return void (line += '<br>')
    const words = joinRuns(line)
    const sign = mark.trim()
    line = mark = ''
    closeTable()
    if (sign && words.trim()) return void points.push({ level: state.depth, ordered: /^\(?(\d+|[a-z]{1,4})[.)]/i.test(sign), html: words })
    closeList()
    if (words.trim()) html.push(state.level >= 0 && state.level < 6 ? `<h${state.level + 1}>${words}</h${state.level + 1}>` : `<p>${words}</p>`)
  }

  for (const [, word, value, hex, sign, brace, plain] of text.matchAll(/\\([a-z]+)(-?\d+)? ?|\\'([\da-f]{2})|\\([^a-z\d])|([{}])|([^\\{}\r\n]+)/gi)) {
    if (hex) {
      if (ignore) ignore--
      else waiting.push(parseInt(hex, 16))
      continue
    }
    if (plain) {
      const kept = plain.slice(ignore)
      ignore = Math.max(0, ignore - plain.length)
      if (state.into === 'picture') say(kept)
      // The second byte of a letter can also look like a plain one.
      else for (const letter of kept) waiting.push(letter.charCodeAt(0) & 0xff)
      continue
    }
    flush()
    ignore = 0
    if (brace === '{') {
      stack.push(state)
      state = { ...state }
    } else if (brace === '}') {
      const before = stack.pop()
      if (!before) break
      if (state.into === 'picture' && before.into !== 'picture') {
        if (image.type && image.hex) line += `<img src="data:image/${image.type};base64,${toBase64(Uint8Array.from(image.hex.match(/[\da-f]{2}/gi) ?? [], (pair) => parseInt(pair, 16)))}" alt="">`
        image = { type: '', hex: '' }
      }
      state = before
    } else if (sign) {
      if (sign === '*') {
        optional = true
        continue
      }
      if (sign === '\n' || sign === '\r') {
        if (!state.skip) paragraph()
      } else say(SIGNS[sign] ?? sign)
    } else if (word === 'fldinst' && state.field) state.into = 'field'
    else if (word === 'pntext' || word === 'listtext') state.into = 'mark'
    // Of the two copies of a picture, this is the good one.
    else if ((optional && word !== 'shppict') || SKIPPED.has(word)) state.skip = true
    else if (!state.skip) {
      const on = value !== '0'
      switch (word) {
        case 'par': case 'sect': case 'page': paragraph(); break
        case 'line': line += '<br>'; break
        case 'pard': Object.assign(state, { level: -1, depth: 0, inTable: false }); break
        case 'intbl': state.inTable = true; break
        case 'outlinelevel': state.level = +(value ?? 0); break
        case 'ilvl': state.depth = +(value ?? 0); break
        case 'cell': cells.push(line.replace(/(<br>)+$/, '')); line = mark = ''; break
        case 'row': closeList(); table.push(cells); cells = []; line = ''; break
        case 'plain': Object.assign(state, { bold: false, italic: false, strike: false, hidden: false }); break
        case 'b': state.bold = on; break
        case 'i': state.italic = on; break
        case 'strike': state.strike = on; break
        case 'v': state.hidden = on; break
        case 'uc': state.unicodeSkip = +(value ?? 1); break
        case 'u': {
          // Emoji come as two halves.
          const letter = String.fromCharCode(+value! & 0xffff)
          if (/[\ud800-\udbff]/.test(letter)) half = letter
          else {
            say(half + letter)
            half = ''
          }
          ignore = state.unicodeSkip
          break
        }
        case 'field': state.field = { code: '' }; break
        case 'pict': state.into = 'picture'; break
        case 'pngblip': image.type = 'png'; break
        case 'jpegblip': image.type = 'jpeg'; break
        default: if (word in SIGNS) say(SIGNS[word])
      }
    }
    optional = false
  }
  flush()
  state.inTable = false
  paragraph()
  closeList()
  closeTable()
  return html.join('\n')
}
