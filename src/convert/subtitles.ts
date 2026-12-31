import { formatOf, rename, type FormatId } from './formats'
import { readText } from './text'
import { Problem, type Job, type Result } from './types'

/** One line of subtitles. The text may hold <i>, <b> and <u>, as in SRT and VTT. */
export type Cue = { start: number; end: number; text: string }

export async function convertSubtitles({ file, from, to }: Job): Promise<Result> {
  const cues = readCues(await readText(file), from)
  if (!cues.length) throw new Problem('There are no subtitles in this file.')
  const lost = from === 'ass' && to !== 'ass' && to !== 'txt' && to !== 'lrc' && 'Colours, fonts and places on screen are left out'
  return { files: [new File([writeCues(cues, to)], rename(file.name, to), { type: formatOf(to).mime })], note: lost || undefined }
}

/** 1:02:03,450 or 02:03.45, in seconds. */
function seconds(time: string) {
  const [last, minutes = '0', hours = '0'] = time.trim().replace(',', '.').split(':').reverse()
  return +hours * 3600 + +minutes * 60 + +last
}

export function readCues(text: string, from: FormatId): Cue[] {
  const lines = text.replace(/\r\n?/g, '\n')
  const cues = from === 'ass' ? readAss(lines) : from === 'lrc' ? readLrc(lines) : from === 'sbv' ? readSbv(lines) : readBlocks(lines, from === 'vtt')
  return cues.filter((cue) => cue.text && cue.end >= cue.start).sort((a, b) => a.start - b.start)
}

function readBlocks(text: string, web: boolean): Cue[] {
  return text.split(/\n[ \t]*\n/).flatMap((block) => {
    const lines = block.trim().split('\n')
    const at = lines.findIndex((line) => line.includes('-->'))
    const times = /([\d:.,]+)\s*-->\s*([\d:.,]+)/.exec(lines[at] ?? '')
    if (!times || at > 1) return []
    let said = lines.slice(at + 1).join('\n').trim()
    if (web) said = plain(said.replace(/<(?!\/?[ibu]>)[^>]*>/g, ''))
    else said = said.replace(/<\/?font[^>]*>/gi, '').replace(/\{\\[^}]*\}/g, '')
    return [{ start: seconds(times[1]), end: seconds(times[2]), text: said }]
  })
}

/** YouTube's own kind: both times on one line, then the text. */
const readSbv = (text: string): Cue[] => text.split(/\n[ \t]*\n/).flatMap((block) => {
  const [times, ...said] = block.trim().split('\n')
  const [, start, end] = /^([\d:.]+),([\d:.]+)$/.exec(times.trim()) ?? []
  return start ? [{ start: seconds(start), end: seconds(end), text: said.join('\n').trim() }] : []
})

/** How long the last line of a song stays, since nothing says so. */
const LAST = 5

/** Each line only says when it starts, and stays until the next one. */
function readLrc(text: string): Cue[] {
  const later = -Number(/\[offset:\s*([+-]?\d+)\s*\]/i.exec(text)?.[1] ?? 0) / 1000
  const lines = text.split('\n').flatMap((line) => {
    const [, stamps, said] = /^\s*((?:\[\d+:[\d.:]+\]\s*)+)(.*)$/.exec(line) ?? []
    // A line that is sung more than once has all of its times in front.
    return stamps ? [...stamps.matchAll(/\[([\d.:]+)\]/g)].map(([, time]) => ({ start: Math.max(0, seconds(time) + later), text: said.replace(/<[\d.:]+>/g, '').trim() })) : []
  }).sort((a, b) => a.start - b.start)
  return lines.map((line, i) => ({ ...line, end: lines[i + 1]?.start ?? line.start + LAST }))
}

const plain = (text: string) => text.replace(/&nbsp;/g, ' ').replace(/&lrm;|&rlm;/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')

function readAss(text: string): Cue[] {
  let fields: string[] = []
  let events = false
  return text.split('\n').flatMap((line) => {
    if (line.startsWith('[')) events = /^\[events\]/i.test(line)
    if (events && /^format:/i.test(line)) fields = line.slice(7).split(',').map((name) => name.trim().toLowerCase())
    if (!events || !/^dialogue:/i.test(line)) return []
    // The text comes last and may hold commas of its own.
    const parts = line.slice(9).split(',')
    const value = (name: string) => parts[fields.indexOf(name)] ?? ''
    const said = parts.slice(fields.length - 1).join(',')
    // Shapes are drawn with letters and numbers that make no sense as text.
    if (/\\p[1-9]/.test(said)) return []
    return [{ start: seconds(value('start')), end: seconds(value('end')), text: fromAssTags(said).trim() }]
  })
}

function fromAssTags(text: string) {
  const open: string[] = []
  const said = text.replace(/\{([^}]*)\}/g, (_, tags: string) =>
    [...tags.matchAll(/\\([ibu])(\d+)(?![\w&])/g)].map(([, tag, value]) => {
      const on = value !== '0'
      if (on === open.includes(tag)) return ''
      if (on) return open.push(tag), `<${tag}>`
      // Close what was opened later too, and open that again.
      const inner = open.splice(open.indexOf(tag)).slice(1)
      open.push(...inner)
      return [...inner].reverse().map((t) => `</${t}>`).join('') + `</${tag}>` + inner.map((t) => `<${t}>`).join('')
    }).join(''),
  )
  return (said + open.reverse().map((tag) => `</${tag}>`).join('')).replace(/\\N|\\n/g, '\n').replace(/\\h/g, ' ')
}

const pad = (value: number, size = 2) => String(value).padStart(size, '0')

/** hh:mm:ss and a fraction with this many digits. */
function clock(time: number, digits: number, point: string, hourDigits = 2) {
  const unit = 10 ** digits
  const all = Math.round(time * unit)
  const whole = Math.floor(all / unit)
  return `${pad(Math.floor(whole / 3600), hourDigits)}:${pad(Math.floor(whole / 60) % 60)}:${pad(whole % 60)}${point}${pad(all % unit, digits)}`
}

const bare = (text: string) => text.replace(/<\/?[ibu]>/gi, '')
const songClock = (time: number) => {
  const all = Math.round(time * 100)
  return `${pad(Math.floor(all / 6000))}:${pad(Math.floor(all / 100) % 60)}.${pad(all % 100)}`
}

export function writeCues(cues: Cue[], to: FormatId) {
  // An empty line would end the subtitle early.
  const tidy = (text: string) => text.replace(/\n\s*\n/g, '\n')
  if (to === 'txt') return `${cues.map((c) => bare(c.text)).join('\n')}\n`
  if (to === 'lrc') return cues.map((c, i) => {
    const line = `[${songClock(c.start)}]${bare(c.text).replace(/\n/g, ' ')}\n`
    // An empty line takes the words away before a pause.
    return cues[i + 1] && cues[i + 1].start - c.end < 1 ? line : `${line}[${songClock(c.end)}]\n`
  }).join('')
  if (to === 'srt') return cues.map((c, i) => `${i + 1}\n${clock(c.start, 3, ',')} --> ${clock(c.end, 3, ',')}\n${tidy(c.text)}\n`).join('\n')
  if (to === 'vtt') {
    const safe = (text: string) => tidy(text).replace(/&/g, '&amp;').replace(/<(?!\/?[ibu]>)/g, '&lt;').replace(/-->/g, '--&gt;')
    return `WEBVTT\n\n${cues.map((c) => `${clock(c.start, 3, '.')} --> ${clock(c.end, 3, '.')}\n${safe(c.text)}\n`).join('\n')}`
  }
  const styled = (text: string) => text.replace(/<([ibu])>/gi, (_, t) => `{\\${t.toLowerCase()}1}`).replace(/<\/([ibu])>/gi, (_, t) => `{\\${t.toLowerCase()}0}`).replace(/\n/g, '\\N')
  return `[Script Info]
ScriptType: v4.00+
PlayResX: 1920
PlayResY: 1080
WrapStyle: 0
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Default,Arial,64,&H00FFFFFF,&H000000FF,&H00000000,&H80000000,0,0,0,0,100,100,0,0,1,3,1,2,60,60,50,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
${cues.map((c) => `Dialogue: 0,${clock(c.start, 2, '.', 1)},${clock(c.end, 2, '.', 1)},Default,,0,0,0,,${styled(c.text)}`).join('\n')}
`
}
