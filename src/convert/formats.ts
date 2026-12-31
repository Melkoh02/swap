export type Kind = 'image' | 'video' | 'audio' | 'document' | 'pdf' | 'table' | 'subtitles' | 'archive' | 'font'

export type Format = {
  /** Shown to people, and short enough for a file's tile. */
  label: string
  kind: Kind
  /** File endings, the usual one first. */
  ends: string[]
  mime: string
  /** What ImageMagick calls it. */
  magick?: string
  /** It can be opened but not saved. */
  readOnly?: true
  /** What choosing it means, in a few words. */
  about?: string
}

const image = (label: string, ends: string[], mime: string, magick: string, about?: string): Format =>
  ({ label, kind: 'image', ends, mime, magick, ...(about ? { about } : { readOnly: true }) })

/** What cameras write before they make a picture of it. */
export const RAW = ['cr2', 'cr3', 'crw', 'nef', 'nrw', 'arw', 'sr2', 'srf', 'dng', 'raf', 'orf', 'rw2', 'rwl', 'pef', 'srw', 'erf', 'kdc', 'dcr', 'mrw', 'mef', 'mos', 'iiq', '3fr', 'fff', 'x3f'] as const
type Raw = (typeof RAW)[number]
const RAWS = Object.fromEntries(RAW.map((end) => [end, image(end.toUpperCase(), [end], `image/x-${end}`, end.toUpperCase())]))

export const FORMATS = {
  jpg: image('JPG', ['jpg', 'jpeg', 'jfif', 'jpe'], 'image/jpeg', 'JPEG', 'Opens everywhere. Clear areas turn white'),
  png: image('PNG', ['png', 'apng'], 'image/png', 'PNG', 'Exact, and keeps clear areas. Larger files'),
  webp: image('WebP', ['webp'], 'image/webp', 'WEBP', 'Small files for the web. Keeps clear areas and movement'),
  avif: image('AVIF', ['avif'], 'image/avif', 'AVIF', 'The smallest files, but slower to make'),
  gif: image('GIF', ['gif'], 'image/gif', 'GIF', 'Up to 256 colours. Keeps movement'),
  bmp: image('BMP', ['bmp', 'dib'], 'image/bmp', 'BMP', 'For old programs. Very large files'),
  tiff: image('TIFF', ['tiff', 'tif'], 'image/tiff', 'TIFF', 'Exact, for print and archives. Large files'),
  ico: image('ICO', ['ico', 'cur'], 'image/x-icon', 'ICO', 'A website or Windows icon, in six sizes up to 256'),
  jxl: image('JXL', ['jxl'], 'image/jxl', 'JXL', 'Small and sharp, but few programs open it yet'),
  pdf: { label: 'PDF', kind: 'pdf', ends: ['pdf'], mime: 'application/pdf', magick: 'PDF', about: 'Looks the same everywhere, on screen and in print' },
  // The page draws these as PNG first, since only a browser does it well.
  svg: image('SVG', ['svg'], 'image/svg+xml', 'PNG'),
  heic: image('HEIC', ['heic', 'heif', 'hif'], 'image/heic', 'HEIC'),
  psd: image('PSD', ['psd', 'psb'], 'image/vnd.adobe.photoshop', 'PSD'),
  tga: image('TGA', ['tga'], 'image/x-tga', 'TGA'),
  jp2: image('JP2', ['jp2', 'j2k', 'jpf'], 'image/jp2', 'JP2'),
  qoi: image('QOI', ['qoi'], 'image/x-qoi', 'QOI'),
  dds: image('DDS', ['dds'], 'image/vnd-ms.dds', 'DDS'),
  exr: image('EXR', ['exr'], 'image/x-exr', 'EXR'),
  hdr: image('HDR', ['hdr'], 'image/vnd.radiance', 'HDR'),
  pcx: image('PCX', ['pcx'], 'image/x-pcx', 'PCX'),
  pnm: image('PNM', ['pnm', 'ppm', 'pgm', 'pbm', 'pam'], 'image/x-portable-anymap', 'PNM'),
  ...(RAWS as Record<Raw, Format>),

  mp4: { label: 'MP4', kind: 'video', ends: ['mp4', 'm4v'], mime: 'video/mp4', about: 'Plays everywhere' },
  webm: { label: 'WebM', kind: 'video', ends: ['webm'], mime: 'video/webm', about: 'For websites' },
  mov: { label: 'MOV', kind: 'video', ends: ['mov', 'qt'], mime: 'video/quicktime', about: 'For Apple’s programs' },
  mkv: { label: 'MKV', kind: 'video', ends: ['mkv'], mime: 'video/x-matroska', about: 'Holds almost any video as it is' },
  ts: { label: 'TS', kind: 'video', ends: ['ts', 'mts', 'm2ts'], mime: 'video/mp2t', readOnly: true },

  mp3: { label: 'MP3', kind: 'audio', ends: ['mp3'], mime: 'audio/mpeg', about: 'Plays everywhere' },
  m4a: { label: 'M4A', kind: 'audio', ends: ['m4a', 'm4b'], mime: 'audio/mp4', about: 'Sounds better than MP3 at the same size' },
  wav: { label: 'WAV', kind: 'audio', ends: ['wav'], mime: 'audio/wav', about: 'Exact, for editing. Large files' },
  ogg: { label: 'OGG', kind: 'audio', ends: ['ogg', 'oga', 'opus'], mime: 'audio/ogg', about: 'Small files that sound good' },
  flac: { label: 'FLAC', kind: 'audio', ends: ['flac'], mime: 'audio/flac', about: 'Exact, at about half the size of WAV' },
  aac: { label: 'AAC', kind: 'audio', ends: ['aac'], mime: 'audio/aac', readOnly: true },
  aiff: { label: 'AIFF', kind: 'audio', ends: ['aiff', 'aif', 'aifc'], mime: 'audio/aiff', readOnly: true },

  docx: { label: 'Word', kind: 'document', ends: ['docx'], mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', about: 'For Word, Pages or Google Docs' },
  html: { label: 'HTML', kind: 'document', ends: ['html', 'htm', 'xhtml'], mime: 'text/html', about: 'A web page in one file' },
  md: { label: 'MD', kind: 'document', ends: ['md', 'markdown'], mime: 'text/markdown', about: 'Markdown: plain text with simple marks for headings and lists' },
  epub: { label: 'EPUB', kind: 'document', ends: ['epub'], mime: 'application/epub+zip', about: 'A book for e-readers' },
  txt: { label: 'TXT', kind: 'document', ends: ['txt', 'text'], mime: 'text/plain', about: 'Only the text' },
  odt: { label: 'ODT', kind: 'document', ends: ['odt', 'ott'], mime: 'application/vnd.oasis.opendocument.text', readOnly: true },
  rtf: { label: 'RTF', kind: 'document', ends: ['rtf'], mime: 'application/rtf', readOnly: true },
  pptx: { label: 'PPTX', kind: 'document', ends: ['pptx', 'ppsx'], mime: 'application/vnd.openxmlformats-officedocument.presentationml.presentation', readOnly: true },
  fb2: { label: 'FB2', kind: 'document', ends: ['fb2'], mime: 'application/x-fictionbook+xml', readOnly: true },

  csv: { label: 'CSV', kind: 'table', ends: ['csv'], mime: 'text/csv', about: 'A plain table that any program opens' },
  tsv: { label: 'TSV', kind: 'table', ends: ['tsv', 'tab'], mime: 'text/tab-separated-values', about: 'Like CSV, with tabs in place of commas' },
  xlsx: { label: 'Excel', kind: 'table', ends: ['xlsx'], mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', about: 'A spreadsheet, for Excel, Sheets or Numbers' },
  json: { label: 'JSON', kind: 'table', ends: ['json'], mime: 'application/json', about: 'For code. The first row names the fields' },
  yaml: { label: 'YAML', kind: 'table', ends: ['yaml', 'yml'], mime: 'application/yaml', about: 'For settings files. Easy to read' },
  xml: { label: 'XML', kind: 'table', ends: ['xml'], mime: 'application/xml', about: 'For older systems' },
  jsonl: { label: 'JSONL', kind: 'table', ends: ['jsonl', 'ndjson'], mime: 'application/jsonl', about: 'JSON with one row on each line, for large data' },
  toml: { label: 'TOML', kind: 'table', ends: ['toml'], mime: 'application/toml', about: 'For settings files. Empty values are left out' },
  ods: { label: 'ODS', kind: 'table', ends: ['ods'], mime: 'application/vnd.oasis.opendocument.spreadsheet', readOnly: true },

  srt: { label: 'SRT', kind: 'subtitles', ends: ['srt'], mime: 'application/x-subrip', about: 'Works in almost every player' },
  vtt: { label: 'VTT', kind: 'subtitles', ends: ['vtt'], mime: 'text/vtt', about: 'For video on websites' },
  ass: { label: 'ASS', kind: 'subtitles', ends: ['ass', 'ssa'], mime: 'text/x-ssa', about: 'For styling in a subtitle editor' },
  lrc: { label: 'LRC', kind: 'subtitles', ends: ['lrc'], mime: 'application/x-lrc', about: 'Song words for music players' },
  sbv: { label: 'SBV', kind: 'subtitles', ends: ['sbv'], mime: 'text/x-sbv', readOnly: true },

  zip: { label: 'ZIP', kind: 'archive', ends: ['zip', 'cbz', 'jar', 'apk'], mime: 'application/zip', about: 'Opens on any computer or phone' },
  tgz: { label: 'TGZ', kind: 'archive', ends: ['tgz', 'gz'], mime: 'application/gzip', about: 'The same as tar.gz. For Linux and Mac' },
  tar: { label: 'TAR', kind: 'archive', ends: ['tar'], mime: 'application/x-tar', about: 'Holds files together without making them smaller' },
  sevenZip: { label: '7Z', kind: 'archive', ends: ['7z', 'cb7'], mime: 'application/x-7z-compressed', readOnly: true },
  rar: { label: 'RAR', kind: 'archive', ends: ['rar', 'cbr'], mime: 'application/vnd.rar', readOnly: true },
  xz: { label: 'XZ', kind: 'archive', ends: ['xz', 'txz'], mime: 'application/x-xz', readOnly: true },
  bz2: { label: 'BZ2', kind: 'archive', ends: ['bz2', 'tbz2', 'tbz'], mime: 'application/x-bzip2', readOnly: true },
  cab: { label: 'CAB', kind: 'archive', ends: ['cab'], mime: 'application/vnd.ms-cab-compressed', readOnly: true },
  iso: { label: 'ISO', kind: 'archive', ends: ['iso'], mime: 'application/x-iso9660-image', readOnly: true },

  woff2: { label: 'WOFF2', kind: 'font', ends: ['woff2'], mime: 'font/woff2', about: 'The smallest, for websites' },
  woff: { label: 'WOFF', kind: 'font', ends: ['woff'], mime: 'font/woff', about: 'For websites that serve very old browsers' },
  ttf: { label: 'TTF', kind: 'font', ends: ['ttf'], mime: 'font/ttf', about: 'To install on a computer. A font drawn the OTF way is saved as OTF' },
  otf: { label: 'OTF', kind: 'font', ends: ['otf'], mime: 'font/otf', readOnly: true },
  ttc: { label: 'TTC', kind: 'font', ends: ['ttc', 'otc'], mime: 'font/collection', readOnly: true },
} satisfies Record<string, Format>

export type FormatId = keyof typeof FORMATS

export const formatOf = (id: FormatId): Format => FORMATS[id]
const IDS = Object.keys(FORMATS) as FormatId[]

/** What a file is, from its name or else from what the browser says about it. */
export function detect(name: string, mime = ''): FormatId | null {
  const end = /\.([^.]+)$/.exec(name)?.[1].toLowerCase()
  return IDS.find((id) => end && formatOf(id).ends.includes(end)) ?? IDS.find((id) => mime && formatOf(id).mime === mime.split(';')[0]) ?? null
}

const saved = (kind: Kind) => IDS.filter((id) => formatOf(id).kind === kind && !formatOf(id).readOnly)
const SOUND = saved('audio')
const MOVING: FormatId[] = ['gif', 'webp']

/** What files of one kind can all become, in groups. */
export function targetsFor(kind: Kind, sources: FormatId[]): FormatId[][] {
  if (kind === 'video') return [[...saved('video'), 'gif'], SOUND]
  if (kind === 'image') {
    const pictures: FormatId[] = [...saved('image'), 'pdf']
    return sources.length && sources.every((id) => MOVING.includes(id)) ? [pictures, ['mp4', 'webm']] : [pictures]
  }
  if (kind === 'document') return [['pdf', ...saved('document')]]
  if (kind === 'pdf') return [['pdf', 'jpg', 'png', 'txt']]
  if (kind === 'subtitles') return [[...saved(kind), 'txt']]
  return [saved(kind)]
}

export const ACCEPT = IDS.flatMap((id) => formatOf(id).ends.map((end) => `.${end}`)).join()

export const rename = (name: string, target: FormatId, number?: number) =>
  `${name.replace(/(\.tar)?\.[^.]+$/i, '') || 'file'}${number ? `-${number}` : ''}.${formatOf(target).ends[0]}`
