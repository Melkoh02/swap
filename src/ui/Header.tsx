import '../app-menu/app-menu.js'
import { Download, MonitorDown, Plus } from 'lucide-react'
import { download, joinPdfs } from '../download'
import { install, useInstall } from '../install'
import { convertAll, stop } from '../queue'
import { joins, useSwap, type Item } from '../store'
import { pickFiles } from './pickFiles'

export function Header() {
  const empty = useSwap((s) => !s.items.length)
  const canInstall = useInstall((s) => !!s.prompt)
  return (
    <header className="header">
      <app-menu current="swap" />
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
  const joinPictures = useSwap((s) => joins('image', s))
  const joinDocuments = useSwap((s) => joins('pdf', s))
  if (!items.length) return null
  if (running) return <button type="button" className="primary" onClick={stop}>Stop</button>
  const waiting = items.filter((item) => item.status === 'waiting').length
  if (waiting) return <button type="button" className="primary" onClick={convertAll}>{waiting === 1 ? 'Convert' : `Convert ${waiting} files`}</button>
  const made = (some: Item[]) => some.flatMap((item) => item.result?.files ?? [])
  const parts = [
    { name: 'pictures.pdf', files: joinPictures ? made(items.filter((item) => item.kind === 'image')) : [] },
    { name: 'joined.pdf', files: joinDocuments ? made(items.filter((item) => item.kind === 'pdf')) : [] },
  ].filter(({ files }) => files.length > 1)
  const files = made(items)
  const alone = files.filter((file) => !parts.some((part) => part.files.includes(file)))
  const count = alone.length + parts.length
  const take = async () => {
    const joined: File[] = []
    for (const part of parts) {
      const one = await joinPdfs(part.files, part.name)
      if (!one) return
      joined.push(one)
    }
    await download([...joined, ...alone])
  }
  return <button type="button" className="primary" disabled={!files.length} onClick={take}><Download />{count > 1 ? 'Download all' : 'Download'}</button>
}
