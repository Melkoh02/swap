import { create } from 'zustand'
import { detect, formatOf, targetsFor, type FormatId, type Kind } from './convert/formats'
import type { Result, Settings } from './convert/types'

export type Item = {
  id: number
  file: File
  from: FormatId
  kind: Kind
  status: 'waiting' | 'working' | 'done' | 'failed'
  progress: number
  /** What is happening now, or why it failed. */
  text?: string
  result?: Result
}

type State = {
  items: Item[]
  targets: Record<Kind, FormatId>
  settings: Settings
  running: boolean
  notice: string | null
  /** The file being looked at: whose it is, and which of its files. */
  preview: { id: number; file: number } | null
}

const SAVED = 'swap-choices'
const TARGETS: State['targets'] = { image: 'jpg', video: 'mp4', audio: 'mp3', document: 'pdf', pdf: 'jpg', archive: 'zip', font: 'woff2', table: 'json', subtitles: 'srt' }
const SETTINGS: Settings = { quality: 85, side: 0, most: 0, join: false, strip: false, lines: 0, videoQuality: 'same', gifWidth: 480, gifRate: 10, pages: 'join', dpi: 150, bitrate: 192 }

function remembered(): Pick<State, 'targets' | 'settings'> {
  try {
    const saved = JSON.parse(localStorage.getItem(SAVED) ?? '{}')
    const targets = { ...TARGETS }
    for (const kind of Object.keys(TARGETS) as Kind[]) {
      // A format could go away in a later version.
      if (targetsFor(kind, []).flat().includes(saved.targets?.[kind])) targets[kind] = saved.targets[kind]
    }
    return { targets, settings: { ...SETTINGS, ...saved.settings } }
  } catch {
    return { targets: TARGETS, settings: SETTINGS }
  }
}

export const useSwap = create<State>(() => ({ items: [], running: false, notice: null, preview: null, ...remembered() }))
const { getState: get, setState: set } = useSwap

useSwap.subscribe((now, before) => {
  if (now.targets === before.targets && now.settings === before.settings) return
  try {
    localStorage.setItem(SAVED, JSON.stringify({ targets: now.targets, settings: now.settings }))
  } catch {
    // Private windows may refuse. The choices then last until the page closes.
  }
})

export const notify = (notice: string | null) => set({ notice })

export const openPreview = (id: number) => set({ preview: { id, file: 0 } })
export const closePreview = () => set({ preview: null })

let nextId = 1

export function addFiles(files: File[]) {
  const unknown: string[] = []
  const added = files.flatMap((file): Item[] => {
    const from = detect(file.name, file.type)
    if (!from) {
      unknown.push(file.name)
      return []
    }
    return [{ id: nextId++, file, from, kind: formatOf(from).kind, status: 'waiting', progress: 0 }]
  })
  set({ items: [...get().items, ...added] })
  if (unknown.length) notify(unknown.length === 1 ? `${unknown[0]} is not a file Swap can open.` : `${unknown.length} of these are not files Swap can open.`)
  checkTargets()
}

export function removeItem(id: number) {
  set({ items: get().items.filter((item) => item.id !== id) })
  checkTargets()
}

/** Files that will become one PDF are put in it in this order. */
export function moveUp(id: number) {
  const items = [...get().items]
  const from = items.findIndex((item) => item.id === id)
  const to = items.findLastIndex((item, i) => i < from && item.kind === items[from].kind)
  if (to < 0) return
  ;[items[to], items[from]] = [items[from], items[to]]
  set({ items })
}

/** Whether the files of a kind end up in one PDF. */
export const joins = (kind: Kind, { targets, settings }: Pick<State, 'targets' | 'settings'>) =>
  targets[kind] === 'pdf' && (kind === 'image' ? settings.join : kind === 'pdf' && settings.pages === 'join')

export const clearKind = (kind: Kind) => set({ items: get().items.filter((item) => item.kind !== kind) })

export const updateItem = (id: number, change: Partial<Item>) => set({ items: get().items.map((item) => (item.id === id ? { ...item, ...change } : item)) })

export const targetsOf = (kind: Kind, items: Item[]) => targetsFor(kind, items.filter((item) => item.kind === kind).map((item) => item.from))

/** A photo next to a GIF can't become a video, so that choice may go away. */
function checkTargets() {
  const { targets, items } = get()
  if (!targetsOf('image', items).flat().includes(targets.image)) chooseTarget('image', TARGETS.image)
}

/** What was made with other choices no longer fits them. A new id also ends a conversion that is still going. */
const startOver = (kinds: Kind[]) => get().items.map((item): Item =>
  kinds.includes(item.kind) && item.status !== 'waiting' ? { ...item, id: nextId++, status: 'waiting', progress: 0, text: undefined, result: undefined } : item)

export function chooseTarget(kind: Kind, target: FormatId) {
  if (get().targets[kind] !== target) set({ targets: { ...get().targets, [kind]: target }, items: startOver([kind]) })
}

export const chooseSetting = (kind: Kind, change: Partial<Settings>) => set({ settings: { ...get().settings, ...change }, items: 'join' in change ? get().items : startOver(
  // The sound of a video and a sound file share the same choice.
  'bitrate' in change ? ['audio', 'video'] : [kind],
) })
