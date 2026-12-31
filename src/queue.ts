import { formatOf } from './convert/formats'
import type { Job, Reply, Settings } from './convert/types'
import { useSwap, updateItem, type Item } from './store'

/*
 * Conversions run in workers, so the page never freezes. Video and sound go one
 * at a time, since each already uses the whole video chip. The rest go two by two.
 */
type Lane = { takes: (item: Item) => boolean; workers: number }
const isMedia = (item: Item) => item.kind === 'video' || item.kind === 'audio'
const strong = navigator.hardwareConcurrency >= 4 && !matchMedia('(pointer: coarse)').matches
const LANES: Lane[] = [
  { takes: isMedia, workers: 1 },
  { takes: (item) => !isMedia(item), workers: strong ? 2 : 1 },
]

const { getState: get, setState: set } = useSwap
const workers = new Map<Worker, () => void>()
/** Changes when a run starts or is stopped, so what is left of an earlier one can tell. */
let round = 0

export async function convertAll() {
  if (get().running) return
  const mine = ++round
  set({ running: true })
  await Promise.all(LANES.flatMap((lane) => Array.from({ length: lane.workers }, () => work(lane, mine))))
  if (round === mine) set({ running: false })
}

/** One worker takes files until none are left. Then it goes, and gives its memory back. */
async function work(lane: Lane, mine: number) {
  let worker: Worker | undefined
  while (round === mine) {
    const item = get().items.find((candidate) => candidate.status === 'waiting' && lane.takes(candidate))
    if (!item) break
    updateItem(item.id, { status: 'working', progress: 0, text: 'Converting…' })
    const { targets, settings } = get()
    const job: Job = { file: item.file, from: item.from, to: targets[item.kind], settings }
    try {
      if (item.from === 'svg') job.file = await drawSvg(item.file, settings)
      if (round !== mine) break
      worker ??= new Worker(new URL('./convert/worker.ts', import.meta.url), { type: 'module' })
      const reply = await run(worker, job, item.id)
      if (reply.type === 'done') {
        updateItem(item.id, { status: 'done', progress: 1, text: undefined, result: reply.result })
        continue
      }
      if (reply.type === 'failed') updateItem(item.id, { status: 'failed', text: reply.message })
    } catch (error) {
      updateItem(item.id, { status: 'failed', text: error instanceof Error ? error.message : String(error) })
    }
    // A failure can leave an engine in a bad state, so the next file gets a new one.
    worker?.terminate()
    worker = undefined
  }
  worker?.terminate()
}

function run(worker: Worker, job: Job, id: number) {
  return new Promise<Extract<Reply, { type: 'done' | 'failed' }> | { type: 'stopped' }>((resolve) => {
    const end = (reply: Parameters<typeof resolve>[0]) => {
      unwatch()
      workers.delete(worker)
      resolve(reply)
    }
    const unwatch = useSwap.subscribe(({ items }) => {
      if (!items.some((item) => item.id === id)) end({ type: 'stopped' })
    })
    workers.set(worker, () => end({ type: 'stopped' }))
    worker.onmessage = ({ data }: MessageEvent<Reply>) => {
      if (data.type === 'step') updateItem(id, { text: data.text })
      else if (data.type === 'progress') updateItem(id, { progress: data.value })
      else end(data)
    }
    worker.onerror = (event) => {
      event.preventDefault()
      end({ type: 'failed', message: navigator.onLine ? 'The converter stopped working on this file. It may be too big for this browser.' : 'The converter for this format could not be downloaded. Check your connection and try again.' })
    }
    worker.postMessage(job)
  })
}

/** What was being converted goes back in line. */
export function stop() {
  round++
  for (const [worker, end] of [...workers]) {
    end()
    worker.terminate()
  }
  set({ running: false, items: get().items.map((item) => (item.status === 'working' ? { ...item, status: 'waiting', progress: 0, text: undefined } : item)) })
}

/** Browsers draw SVG better than the picture converter, but only on the page itself. */
async function drawSvg(file: File, settings: Settings): Promise<File> {
  const url = URL.createObjectURL(new Blob([file], { type: 'image/svg+xml' }))
  try {
    const picture = new Image()
    picture.src = url
    await picture.decode().catch(() => {
      throw new Error(`This file could not be read. It may be damaged, or not really ${formatOf('svg').label}.`)
    })
    const [width, height] = [picture.naturalWidth || 1024, picture.naturalHeight || 1024]
    // It has no size of its own in pixels, so a small drawing need not become a tiny picture.
    const scale = (settings.side || Math.max(1024, width, height)) / Math.max(width, height)
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(width * scale))
    canvas.height = Math.max(1, Math.round(height * scale))
    canvas.getContext('2d')!.drawImage(picture, 0, 0, canvas.width, canvas.height)
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve))
    if (!blob) throw new Error('This drawing is too big for this browser. Choose a smaller size.')
    return new File([blob], file.name, { type: 'image/png' })
  } finally {
    URL.revokeObjectURL(url)
  }
}
