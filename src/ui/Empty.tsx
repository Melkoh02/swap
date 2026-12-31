import type { Kind } from '../convert/formats'
import { pickFiles } from './pickFiles'

const KINDS: { kind: Kind; from: string; to: string; text: string }[] = [
  { kind: 'image', from: 'HEIC', to: 'JPG', text: 'Pictures' },
  { kind: 'video', from: 'MOV', to: 'MP4', text: 'Video' },
  { kind: 'audio', from: 'WAV', to: 'MP3', text: 'Sound' },
  { kind: 'document', from: 'Word', to: 'PDF', text: 'Documents' },
  { kind: 'table', from: 'CSV', to: 'JSON', text: 'Tables' },
  { kind: 'subtitles', from: 'SRT', to: 'VTT', text: 'Subtitles' },
  { kind: 'archive', from: 'RAR', to: 'ZIP', text: 'Archives' },
  { kind: 'font', from: 'TTF', to: 'WOFF2', text: 'Fonts' },
]

export function Empty() {
  return (
    <button type="button" className="empty" onClick={pickFiles}>
      <span className="samples" aria-hidden="true">
        {KINDS.map(({ kind, from, to, text }) => (
          <span key={kind} data-kind={kind}><span className="tile"><i>{from}</i><i>{to}</i></span>{text}</span>
        ))}
      </span>
      <strong><span className="with-mouse">Drop files here, or click to choose</span><span className="with-touch">Tap to choose files</span></strong>
      <span className="promise">They are converted on your device and never uploaded.</span>
    </button>
  )
}
