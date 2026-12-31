import { formatOf } from './formats'
import { Problem, type Job, type Reply, type Result, type Tell } from './types'

/** Runs one conversion at a time. Each engine is only fetched when a file needs it. */
const say = (reply: Reply) => postMessage(reply)

async function convert(job: Job, tell: Tell): Promise<Result> {
  switch (formatOf(job.from).kind) {
    case 'image': return (await import('./image')).convertImage(job, tell)
    case 'video':
    case 'audio': return (await import('./media')).convertMedia(job, tell)
    case 'document': return (await import('./document')).convertDocument(job, tell)
    case 'pdf': return (await import('./pdf')).convertPdf(job, tell)
    case 'table': return (await import('./table')).convertTable(job)
    case 'archive': return (await import('./archive')).convertArchive(job, tell)
    case 'font': return (await import('./font')).convertFont(job)
    case 'subtitles': return (await import('./subtitles')).convertSubtitles(job)
  }
}

onmessage = async ({ data }: MessageEvent<Job>) => {
  try {
    say({ type: 'done', result: await convert(data, say) })
  } catch (error) {
    if (!(error instanceof Problem)) console.warn(`${data.file.name} could not be converted`, error)
    say({ type: 'failed', message: error instanceof Problem ? error.message : explain(error, data) })
  }
}

function explain(error: unknown, job: Job) {
  const text = String(error)
  if (/dynamically imported module|Failed to fetch|NetworkError|Load failed/i.test(text)) return 'The converter for this format could not be downloaded. Check your connection and try again.'
  if (/memory|allocation|RangeError|cache resources exhausted/i.test(text)) return 'This file is too big for the memory this browser has. Try a smaller size.'
  return `This file could not be read. It may be damaged, or not really ${formatOf(job.from).label}.`
}
