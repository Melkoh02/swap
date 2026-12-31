import { ArrowUp, Download, Eye, RotateCw, X } from 'lucide-react'
import type { CSSProperties } from 'react'
import { formatOf, type FormatId } from '../convert/formats'
import { download } from '../download'
import { convertAll } from '../queue'
import { moveUp, openPreview, removeItem, updateItem, type Item } from '../store'
import { sizeText } from './size'

export function Row({ item, target, movable }: { item: Item; target: FormatId; movable: boolean }) {
  const { id, file, status, progress, result } = item
  return (
    <li className="file" data-status={status}>
      {result && <button type="button" className="open" aria-label={`Look at ${file.name} as ${formatOf(target).label}`} onClick={() => openPreview(id)} />}
      <span className="tile" aria-hidden="true">
        {[item.from, target].map((id, side) => <i key={side} data-long={formatOf(id).label.length > 4 || undefined}>{formatOf(id).label}</i>)}
      </span>
      <span className="what">
        <b title={file.name}>{result?.files.length === 1 ? result.files[0].name : file.name}</b>
        <span role={status === 'failed' ? 'alert' : undefined}><Status item={item} /></span>
      </span>
      {movable && <button type="button" className="tool quiet" title="Move up" aria-label={`Move ${file.name} up`} onClick={() => moveUp(id)}><ArrowUp /></button>}
      {status === 'failed' && <button type="button" className="tool" title="Try again" aria-label={`Try ${file.name} again`} onClick={() => { updateItem(id, { status: 'waiting', progress: 0, text: undefined }); convertAll() }}><RotateCw /></button>}
      {result && <span className="tool eye" aria-hidden="true"><Eye /></span>}
      {result && <button type="button" className="tool" title="Download" aria-label={`Download ${file.name} as ${formatOf(target).label}`} onClick={() => download(result.files)}><Download /></button>}
      <button type="button" className="tool quiet" title="Remove" aria-label={`Remove ${file.name}`} onClick={() => removeItem(id)}><X /></button>
      {status === 'working' && (
        // Pictures give no progress of their own, so the line then only shows that something is going on.
        <span className="progress" data-unknown={!progress} style={{ '--done': progress } as CSSProperties} role="progressbar" aria-label={file.name} aria-valuenow={progress ? Math.round(progress * 100) : undefined} />
      )}
    </li>
  )
}

function Status({ item: { file, status, text, progress, result } }: { item: Item }) {
  if (status === 'failed') return text
  if (status === 'working') return progress ? `${Math.round(progress * 100)}%` : text
  if (!result) return sizeText(file.size)
  const size = result.files.reduce((sum, made) => sum + made.size, 0)
  // Rounded up, so that nothing is ever 100% smaller. A percent or two isn’t worth telling.
  const change = Math.ceil((size / Math.max(1, file.size) - 1) * 100)
  return (
    <>
      {result.files.length > 1 && `${result.files.length} files, `}{sizeText(file.size)} → {sizeText(size)}
      {change <= -5 && <em> {-change}% smaller</em>}
      {result.note && <span className="note">{result.note}.</span>}
    </>
  )
}
