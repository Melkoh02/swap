import { Download, MonitorDown, Plus } from 'lucide-react'
import { download } from '../download'
import { install, useInstall } from '../install'
import { convertAll, stop } from '../queue'
import { useSwap } from '../store'
import { pickFiles } from './pickFiles'

export function Header() {
  const empty = useSwap((s) => !s.items.length)
  const canInstall = useInstall((s) => !!s.prompt)
  return (
    <header className="header">
      <h1>Swap</h1>
      <span className="push" />
      {canInstall && <button type="button" className="tool install" title="Install as an app" onClick={install}><MonitorDown /><b>Install</b></button>}
      {!empty && <button type="button" className="tool" onClick={pickFiles}><Plus /><b>Add files</b></button>}
      <MainButton />
    </header>
  )
}

/** Always the next thing to do: convert, stop, or take the files. */
function MainButton() {
  const items = useSwap((s) => s.items)
  const running = useSwap((s) => s.running)
  if (!items.length) return null
  if (running) return <button type="button" className="primary" onClick={stop}>Stop</button>
  const waiting = items.filter((item) => item.status === 'waiting').length
  if (waiting) return <button type="button" className="primary" onClick={convertAll}>{waiting === 1 ? 'Convert' : `Convert ${waiting} files`}</button>
  const files = items.flatMap((item) => item.result?.files ?? [])
  return <button type="button" className="primary" disabled={!files.length} onClick={() => download(files)}><Download />{files.length > 1 ? 'Download all' : 'Download'}</button>
}
