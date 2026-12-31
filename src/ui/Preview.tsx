import { ArrowLeft, ArrowRight, Copy, Download, Share, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { detect, formatOf } from '../convert/formats'
import { download } from '../download'
import { lookAt, type Look } from '../preview'
import { closePreview, notify, useSwap, type Item } from '../store'
import { Choice } from './controls'
import { Notice } from './Notice'
import { sizeText } from './size'
import { usePresence } from './usePresence'

type Shown = { item: Item; file: File }
type State = { file?: File; look?: Look; problem?: string }

/** Every file that was made, one after another. */
export function Preview() {
  const at = useSwap((s) => s.preview)
  const items = useSwap((s) => s.items)
  const { mounted, closing } = usePresence(!!at, 160)
  const all = items.flatMap((item): Shown[] => item.result?.files.map((file) => ({ item, file })) ?? [])
  const index = all.findIndex(({ item, file }) => item.id === at?.id && file === item.result!.files[at.file])
  // It stays on the page a moment longer than its file is chosen.
  const [last, setLast] = useState<Shown>()
  const now = all[index] ?? last
  if (all[index] && all[index].file !== last?.file) setLast(all[index])
  // A choice can change behind it, and the file is then gone.
  useEffect(() => {
    if (at && index < 0) closePreview()
  }, [at, index])
  if (!mounted || !now) return null
  const go = (step: number) => {
    const next = all[index + step]
    if (next) useSwap.setState({ preview: { id: next.item.id, file: next.item.result!.files.indexOf(next.file) } })
  }
  return <Dialog now={now} closing={closing} place={all.length > 1 && index >= 0 ? `${index + 1} of ${all.length}` : ''} back={index > 0} next={index >= 0 && index < all.length - 1} go={go} />
}

type DialogProps = { now: Shown; closing: boolean; place: string; back: boolean; next: boolean; go: (step: number) => void }

function Dialog({ now: { item, file }, closing, place, back, next, go }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null)
  const [state, setState] = useState<State>({})
  const id = detect(file.name, file.type)!
  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])
  useEffect(() => {
    const stop = new AbortController()
    lookAt(file, id, stop.signal).then(
      (look) => !stop.signal.aborted && setState({ file, look }),
      (error) => !stop.signal.aborted && setState({ file, problem: error instanceof Error ? error.message : String(error) }),
    )
    return () => stop.abort(new DOMException('Closed', 'AbortError'))
  }, [file, id])
  // What the last file showed is not this one's.
  const { look, problem } = state.file === file ? state : {}
  const compare = look?.as === 'picture' && formatOf(item.from).kind === 'image' ? item : undefined
  return (
    <dialog
      ref={ref} className="preview" data-closing={closing} aria-label={file.name}
      onCancel={(event) => {
        event.preventDefault()
        closePreview()
      }}
      onClick={(event) => event.target === ref.current && closePreview()}
      onKeyDown={(event) => {
        // In a video these move through the time.
        if (event.target instanceof HTMLMediaElement) return
        if (event.key === 'ArrowLeft') go(-1)
        if (event.key === 'ArrowRight') go(1)
      }}
    >
      <div className="sheet" data-kind={item.kind}>
        <header>
          <span className="what"><b title={file.name}>{file.name}</b><span>{sizeText(file.size)}{place && `, ${place}`}</span></span>
          <button type="button" className="tool" title="Previous" aria-label="Previous file" disabled={!back} onClick={() => go(-1)}><ArrowLeft /></button>
          <button type="button" className="tool" title="Next" aria-label="Next file" disabled={!next} onClick={() => go(1)}><ArrowRight /></button>
          <button type="button" className="tool" title="Close" aria-label="Close" onClick={closePreview}><X /></button>
        </header>
        <div className="look" data-as={look?.as} key={`${item.id} ${file.name}`}>
          {problem ? <p className="quiet">{problem}</p> : !look ? <p className="quiet waiting">Opening…</p> : <Show look={look} name={file.name} original={compare} onProblem={(text) => setState({ file, problem: text })} />}
        </div>
        <footer>
          <CopyButton look={look} />
          <ShareButton file={file} />
          <button type="button" className="primary" onClick={() => download([file])}><Download />Download</button>
        </footer>
      </div>
      {/* Nothing outside of the dialog can lie on top of it. */}
      <Notice />
    </dialog>
  )
}

type ShowProps = { look: Look; name: string; original?: Item; onProblem: (text: string) => void }

function Show({ look, name, original, onProblem }: ShowProps) {
  const cannot = () => onProblem('This browser can’t show this file. It may still open in other programs.')
  switch (look.as) {
    case 'picture': return <Picture url={look.url} name={name} original={original} onProblem={cannot} />
    case 'video': return <video src={look.url} controls playsInline onError={cannot} />
    case 'audio': return <audio src={look.url} controls onError={cannot} />
    case 'pages': return <>{look.urls.map((url, i) => <img key={url} src={url} alt={`Page ${i + 1}`} />)}{look.more && <p className="quiet">There are more pages in the file.</p>}</>
    // Nothing in it can run or reach this page.
    case 'page': return <iframe sandbox="" srcDoc={look.html} title={name} />
    case 'text': return <><pre tabIndex={0}>{look.text}</pre>{look.more && <p className="quiet">There is more in the file.</p>}</>
    case 'table': {
      const [head = [], ...rows] = look.rows
      return (
        <>
          <table>
            <thead><tr>{head.map((cell, i) => <th key={i}>{cell}</th>)}</tr></thead>
            <tbody>{rows.map((row, r) => <tr key={r}>{row.map((cell, i) => <td key={i}>{cell}</td>)}</tr>)}</tbody>
          </table>
          {look.more && <p className="quiet">There are more rows in the file.</p>}
        </>
      )
    }
    case 'font': return (
      <div className="specimen" style={{ fontFamily: look.family }}>
        {[48, 32, 22, 16].map((size) => <p key={size} style={{ fontSize: size }}>The quick brown fox jumps over the lazy dog</p>)}
        <p>ABCDEFGHIJKLMNOPQRSTUVWXYZ<br />abcdefghijklmnopqrstuvwxyz<br />0123456789 &amp; ! ? @ € ñ ü é</p>
      </div>
    )
  }
}

/** The picture before and after in the same place, so a change shows when one takes the place of the other. */
function Picture({ url, name, original, onProblem }: { url: string; name: string; original?: Item; onProblem: () => void }) {
  const [side, setSide] = useState<'before' | 'after'>('after')
  const [before, setBefore] = useState<string>()
  useEffect(() => {
    if (!original) return
    const stop = new AbortController()
    // Without it there is just no comparison.
    lookAt(original.file, original.from, stop.signal).then((look) => !stop.signal.aborted && look.as === 'picture' && setBefore(look.url), () => {})
    return () => stop.abort(new DOMException('Closed', 'AbortError'))
  }, [original])
  return (
    <>
      <span className="picture">
        <img src={url} alt={name} onError={onProblem} />
        {before && <img src={before} alt="" className="before" data-on={side === 'before'} onError={() => setBefore(undefined)} />}
      </span>
      {before && <Choice label="Show" value={side} options={[{ value: 'before', label: 'Before' }, { value: 'after', label: 'After' }]} onChange={setSide} />}
    </>
  )
}

function CopyButton({ look }: { look?: Look }) {
  if (look?.as !== 'text' && look?.as !== 'picture') return null
  const copy = async () => {
    try {
      if (look.as === 'text') await navigator.clipboard.writeText(look.text)
      // Browsers only take PNG here.
      else await navigator.clipboard.write([new ClipboardItem({ 'image/png': asPng(look.url) })])
      notify('Copied.')
    } catch {
      notify('This browser didn’t allow copying.')
    }
  }
  // Half of a text, or a smaller picture, would be worse than none.
  if (look.as === 'text' ? look.more : !look.exact) return null
  return <button type="button" className="tool" onClick={copy}><Copy /><b>Copy</b></button>
}

async function asPng(url: string) {
  const picture = new Image()
  picture.src = url
  await picture.decode()
  const canvas = Object.assign(document.createElement('canvas'), { width: picture.naturalWidth, height: picture.naturalHeight })
  canvas.getContext('2d')!.drawImage(picture, 0, 0)
  return new Promise<Blob>((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Too big'))), 'image/png'))
}

/** Phones send files on to other apps this way. */
function ShareButton({ file }: { file: File }) {
  if (!matchMedia('(pointer: coarse)').matches || !navigator.canShare?.({ files: [file] })) return null
  return <button type="button" className="tool" onClick={() => navigator.share({ files: [file] }).catch((error) => error.name !== 'AbortError' && notify('This file could not be shared.'))}><Share /><b>Share</b></button>
}
