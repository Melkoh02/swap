import { FORMATS, formatOf, type FormatId, type Kind } from '../convert/formats'
import { chooseSetting, chooseTarget, clearKind, joins, targetsOf, useSwap } from '../store'
import { Choice } from './controls'
import { Options } from './Options'
import { Row } from './Row'

const NAMES: Record<Kind, [string, string]> = {
  image: ['picture', 'pictures'],
  video: ['video', 'videos'],
  audio: ['sound', 'sounds'],
  document: ['document', 'documents'],
  pdf: ['PDF', 'PDFs'],
  table: ['table', 'tables'],
  subtitles: ['subtitle file', 'subtitle files'],
  archive: ['archive', 'archives'],
  font: ['font', 'fonts'],
}

/** All files of one kind. They are converted to the same format. */
export function Group({ kind }: { kind: Kind }) {
  const all = useSwap((s) => s.items)
  const target = useSwap((s) => s.targets[kind])
  const busy = useSwap((s) => s.running && s.items.some((item) => item.kind === kind && item.status !== 'done'))
  const joined = useSwap((s) => joins(kind, s))
  const items = all.filter((item) => item.kind === kind)
  const groups = targetsOf(kind, all)
  const [one, many] = NAMES[kind]
  return (
    <section className="group" data-kind={kind}>
      <header>
        <h2>{items.length} {items.length === 1 ? one : many}</h2>
        {items.length > 1 && !busy && <button type="button" className="tool quiet" onClick={() => clearKind(kind)}>Remove all</button>}
      </header>
      <fieldset disabled={busy} className="settings">
        <legend>What to make of {items.length === 1 ? 'it' : 'them'}</legend>
        {groups.map((formats, i) => (
          <Choice<FormatId>
            key={i} big value={target}
            label={i === 0 ? 'Convert to' : kind === 'image' ? 'or a video' : 'or only the sound'}
            options={formats.map((id) => ({ value: id, label: FORMATS[id].label }))}
            onChange={(id) => chooseTarget(kind, id)}
          />
        ))}
        <p className="about">{kind === 'pdf' && target === 'pdf' ? 'Join several, or take one apart' : formatOf(target).about}.</p>
        <Options kind={kind} target={target} choose={(change) => chooseSetting(kind, change)} />
      </fieldset>
      <ul className="files">
        {items.map((item) => <Row key={item.id} item={item} target={target} movable={joined && items[0] !== item} />)}
      </ul>
    </section>
  )
}
