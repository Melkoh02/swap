import { useEffect, useState } from 'react'
import type { Kind } from './convert/formats'
import { addFiles, useSwap } from './store'
import { Empty } from './ui/Empty'
import { Group } from './ui/Group'
import { Header } from './ui/Header'
import { Notice } from './ui/Notice'
import { Preview } from './ui/Preview'

const ORDER: Kind[] = ['image', 'video', 'audio', 'document', 'pdf', 'table', 'subtitles', 'archive', 'font']

export function App() {
  const items = useSwap((s) => s.items)
  const running = useSwap((s) => s.running)
  const looking = useSwap((s) => !!s.preview)
  const [over, setOver] = useState(false)

  useEffect(() => {
    const paste = (event: ClipboardEvent) => addFiles([...(event.clipboardData?.files ?? [])])
    window.addEventListener('paste', paste)
    return () => window.removeEventListener('paste', paste)
  }, [])
  useEffect(() => {
    if (!running) return
    const ask = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener('beforeunload', ask)
    return () => window.removeEventListener('beforeunload', ask)
  }, [running])

  return (
    <div
      className="app"
      data-over={over}
      onDragOver={(event) => {
        event.preventDefault()
        setOver(true)
      }}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOver(false)
      }}
      onDrop={(event) => {
        event.preventDefault()
        setOver(false)
        addFiles([...event.dataTransfer.files])
      }}
    >
      <Header />
      <main className="main">
        {items.length ? <div className="groups">{ORDER.filter((kind) => items.some((item) => item.kind === kind)).map((kind) => <Group key={kind} kind={kind} />)}</div> : <Empty />}
      </main>
      <Preview />
      {!looking && <Notice />}
    </div>
  )
}
