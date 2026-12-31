import type { FormatId, Kind } from '../convert/formats'
import type { Settings } from '../convert/types'
import { useSwap } from '../store'
import { Choice, Slider, Toggle } from './controls'

type Props = { kind: Kind; target: FormatId; choose: (change: Partial<Settings>) => void }

const has = (target: FormatId, ...list: FormatId[]) => list.includes(target)

/** Only the choices that matter for the format. */
export function Options({ kind, target, choose }: Props) {
  const now = useSwap((s) => s.settings)
  const several = useSwap((s) => s.items.filter((item) => item.kind === kind).length > 1)
  const picture = kind === 'image' && !has(target, 'mp4', 'webm')
  const film = kind === 'video' && has(target, 'mp4', 'webm', 'mov', 'mkv')
  if (kind === 'pdf' && target === 'pdf') {
    return (
      <div className="options">
        <Choice label="Make" value={now.pages} options={[{ value: 'join', label: 'One of them all' }, { value: 'split', label: 'One of each page' }]} onChange={(pages) => choose({ pages })} />
      </div>
    )
  }
  if (kind === 'pdf' && target !== 'txt') {
    return (
      <div className="options">
        {target === 'jpg' && <Slider label="Quality" min={10} max={100} step={5} value={now.quality} display={`${now.quality}%`} onChange={(quality) => choose({ quality })} />}
        <Choice label="Dots an inch" value={now.dpi} options={[{ value: 96, label: '96, screen' }, { value: 150, label: '150' }, { value: 300, label: '300, print' }]} onChange={(dpi) => choose({ dpi })} />
      </div>
    )
  }
  if (!picture && kind !== 'video' && !has(target, 'mp3', 'm4a', 'ogg')) return null
  return (
    <div className="options">
      {picture && has(target, 'jpg', 'webp', 'avif', 'jxl', 'pdf') && (
        <Slider label="Quality" min={10} max={100} step={5} value={now.quality} display={`${now.quality}%`} onChange={(quality) => choose({ quality })} />
      )}
      {picture && has(target, 'jpg', 'webp') && (
        <Choice label="No bigger than" value={now.most} options={[{ value: 0, label: 'Any' }, { value: 5e6, label: '5 MB' }, { value: 2e6, label: '2 MB' }, { value: 1e6, label: '1 MB' }, { value: 5e5, label: '500 KB' }]} onChange={(most) => choose({ most })} />
      )}
      {picture && target !== 'ico' && (
        <Choice label="Longest side" value={now.side} options={[{ value: 0, label: 'Same' }, ...[3840, 1920, 1080, 512].map((value) => ({ value, label: value }))]} onChange={(side) => choose({ side })} />
      )}
      {picture && has(target, 'jpg', 'png', 'webp', 'avif', 'tiff', 'jxl') && (
        <Toggle label="Remove the place, date and camera" value={now.strip} onChange={(strip) => choose({ strip })} />
      )}
      {picture && target === 'pdf' && several && <Toggle label="Join them into one PDF, in this order" value={now.join} onChange={(join) => choose({ join })} />}
      {film && <Choice label="Size" value={now.lines} options={[{ value: 0, label: 'Same' }, ...[1080, 720, 480].map((value) => ({ value, label: `${value}p` }))]} onChange={(lines) => choose({ lines })} />}
      {film && (
        <Choice
          label="Quality" value={now.videoQuality} onChange={(videoQuality) => choose({ videoQuality })}
          options={[{ value: 'same', label: 'Same' }, { value: 'high', label: 'High' }, { value: 'medium', label: 'Medium' }, { value: 'low', label: 'Small file' }]}
        />
      )}
      {kind === 'video' && target === 'gif' && (
        <>
          <Choice label="Width" value={now.gifWidth} options={[320, 480, 640].map((value) => ({ value, label: value }))} onChange={(gifWidth) => choose({ gifWidth })} />
          <Choice label="Movement" value={now.gifRate} options={[{ value: 10, label: 'Smaller file' }, { value: 20, label: 'Smoother' }]} onChange={(gifRate) => choose({ gifRate })} />
        </>
      )}
      {has(target, 'mp3', 'm4a', 'ogg') && (
        <Choice label="Kilobits a second" value={now.bitrate} options={[96, 128, 192, 256, 320].map((value) => ({ value, label: value }))} onChange={(bitrate) => choose({ bitrate })} />
      )}
    </div>
  )
}
