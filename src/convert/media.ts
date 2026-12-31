import {
  ALL_FORMATS, BlobSource, canEncodeAudio, CanvasSink, CanvasSource, Conversion, FlacOutputFormat, getFirstEncodableVideoCodec, Input, MkvOutputFormat,
  MovOutputFormat, Mp3OutputFormat, Mp4OutputFormat, OggOutputFormat, Output, Quality, StreamTarget, WavOutputFormat, WebMOutputFormat,
  type AudioCodec, type ConversionAudioOptions, type ConversionVideoOptions, type InputVideoTrack, type OutputFormat, type VideoCodec,
} from 'mediabunny'
import { formatOf, rename, type FormatId } from './formats'
import type { Frame } from './image'
import { Problem, type Job, type Result, type Settings, type Tell } from './types'

const LONGEST_GIF = 60

/** What each kind of file is written with. Where nothing is named, whatever the source has is kept. */
const OUTPUT: Partial<Record<FormatId, { format: () => OutputFormat; video?: VideoCodec[]; audio?: AudioCodec[] }>> = {
  mp4: { format: () => new Mp4OutputFormat({ fastStart: false }), video: ['avc'], audio: ['aac'] },
  mov: { format: () => new MovOutputFormat({ fastStart: false }), video: ['avc'], audio: ['aac'] },
  webm: { format: () => new WebMOutputFormat(), video: ['vp9', 'vp8', 'av1'], audio: ['opus', 'vorbis'] },
  mkv: { format: () => new MkvOutputFormat() },
  mp3: { format: () => new Mp3OutputFormat(), audio: ['mp3'] },
  m4a: { format: () => new Mp4OutputFormat({ fastStart: false }), audio: ['aac'] },
  wav: { format: () => new WavOutputFormat(), audio: ['pcm-s16'] },
  ogg: { format: () => new OggOutputFormat(), audio: ['opus', 'vorbis'] },
  flac: { format: () => new FlacOutputFormat(), audio: ['flac'] },
}

export async function convertMedia({ file, from, to, settings }: Job, tell: Tell): Promise<Result> {
  const source = from === 'aiff' ? (await import('./aiff')).aiffToWav(new Uint8Array(await file.arrayBuffer())) : file
  using input = new Input({ source: new BlobSource(source), formats: ALL_FORMATS })
  const picture = await input.getPrimaryVideoTrack()
  const sound = await input.getPrimaryAudioTrack()
  const onlySound = formatOf(to).kind === 'audio'
  if (onlySound && !sound) throw new Problem('This video has no sound to save.')
  if (!onlySound && !picture) throw new Problem('There is only sound in this file. Rename it to end in .m4a or .ogg to convert it.')
  if (to === 'gif') return await makeGif(file, picture!, settings, tell)

  const output = OUTPUT[to]!
  const audioCodec = pick(output.audio, await sound?.getCodec())
  if (sound && audioCodec) await helpEncode(audioCodec, tell)
  tell({ type: 'step', text: 'Converting…' })

  const { blob, target } = collect()
  const video = onlySound ? { discard: true } : await videoOptions(picture!, output.video, settings)
  const audio: ConversionAudioOptions = { codec: audioCodec }
  if (['mp3', 'm4a', 'ogg'].includes(to)) {
    audio.quality = new Quality({ bitrate: settings.bitrate * 1000 })
    // Without this, a file already in the format would be copied whatever was chosen.
    audio.forceTranscode = formatOf(from).kind === 'audio' && from === to
  }
  const conversion = await Conversion.init({ input, output: new Output({ format: output.format(), target }), video, audio, showWarnings: false })

  const lost = conversion.discardedTracks.filter((dropped) => dropped.reason !== 'discarded_by_user')
  if (!onlySound && lost.some((dropped) => dropped.track === picture)) {
    throw new Problem(`This browser can’t convert this video (${(await picture!.getCodec()) ?? 'unknown type'}). Try MKV, or another browser.`)
  }
  const soundLost = !!sound && lost.some((dropped) => dropped.track === sound)
  if (!conversion.isValid || (onlySound && soundLost)) throw new Problem('This browser can’t convert the sound in this file. Try another browser.')
  conversion.onProgress = (value) => tell({ type: 'progress', value })
  await conversion.execute()
  return { files: [new File([blob()], rename(file.name, to), { type: formatOf(to).mime })], note: soundLost ? 'Its sound could not be converted, so it is silent' : undefined }
}

/** The source's own codec if the format takes it, since copying is quick and loses nothing. */
const pick = <T extends string>(allowed: T[] | undefined, own: T | null | undefined) => (own && allowed?.includes(own) ? own : allowed?.[0])

async function videoOptions(track: InputVideoTrack, allowed: VideoCodec[] | undefined, settings: Settings): Promise<ConversionVideoOptions> {
  const own = await track.getCodec()
  const [width, height] = [await track.getDisplayWidth(), await track.getDisplayHeight()]
  const scale = settings.lines ? Math.min(1, settings.lines / Math.min(width, height)) : 1
  const even = (size: number) => Math.max(2, Math.round((size * scale) / 2) * 2)
  const changed = scale < 1 || settings.videoQuality !== 'same'
  const options: ConversionVideoOptions = scale < 1 ? { width: even(width), height: even(height), fit: 'fill' } : {}
  if (settings.videoQuality !== 'same') options.quality = new Quality(settings.videoQuality)
  // Copying needs no codec at all, so check for one only if the video has to be made again.
  if (!changed && (!allowed || (own && allowed.includes(own)))) return { codec: own ?? undefined }
  const size = { width: even(width), height: even(height) }
  const wanted: VideoCodec[] = !allowed || allowed[0] === 'avc' ? ['avc', 'hevc', 'vp9', 'av1'] : allowed
  const codec = await getFirstEncodableVideoCodec(wanted, size)
  if (!codec) throw new Problem('This browser can’t make videos of this size. Choose a smaller size, or use Chrome, Edge or Safari.')
  return { ...options, codec }
}

/** Browsers can't write all of these on their own, so the missing ones are fetched. */
async function helpEncode(codec: AudioCodec, tell: Tell) {
  if (!['mp3', 'flac', 'aac'].includes(codec) || (await canEncodeAudio(codec))) return
  tell({ type: 'step', text: 'Getting the sound converter…' })
  if (codec === 'mp3') (await import('@mediabunny/mp3-encoder')).registerMp3Encoder()
  if (codec === 'flac') (await import('@mediabunny/flac-encoder')).registerFlacEncoder()
  if (codec === 'aac') (await import('@mediabunny/aac-encoder')).registerAacEncoder()
}

/** Gathers the output as a Blob, which the browser can keep on disk, so a long video doesn't have to fit in memory. */
export function collect() {
  let whole = new Blob()
  const writable = new WritableStream<{ data: Uint8Array<ArrayBuffer>; position: number }>({
    write({ data, position }) {
      const gap = position > whole.size ? [new Uint8Array(position - whole.size)] : []
      // Now and then something near the start is filled in afterwards.
      whole = new Blob([whole.slice(0, position), ...gap, data, whole.slice(position + data.length)])
    },
  })
  return { blob: () => whole, target: new StreamTarget(writable, { chunked: true }) }
}

async function makeGif(file: File, track: InputVideoTrack, settings: Settings, tell: Tell): Promise<Result> {
  if (!(await track.canDecode())) throw new Problem('This browser can’t play this video, so it can’t make a GIF of it.')
  const { applyPalette, GIFEncoder, quantize } = await import('gifenc')
  tell({ type: 'step', text: 'Converting…' })
  const width = Math.min(settings.gifWidth, await track.getDisplayWidth())
  const height = Math.max(1, Math.round((width * (await track.getDisplayHeight())) / (await track.getDisplayWidth())))
  const start = await track.getFirstTimestamp()
  const length = (await track.computeDuration()) - start
  const count = Math.max(1, Math.round(Math.min(length, LONGEST_GIF) * settings.gifRate))
  const sink = new CanvasSink(track, { width, height, fit: 'fill', poolSize: 1 })
  const gif = GIFEncoder()
  let done = 0
  for await (const frame of sink.canvasesAtTimestamps(Array.from({ length: count }, (_, i) => start + i / settings.gifRate))) {
    done++
    if (!frame) continue
    const { data } = (frame.canvas.getContext('2d') as OffscreenCanvasRenderingContext2D).getImageData(0, 0, width, height)
    const palette = quantize(data, 256)
    gif.writeFrame(applyPalette(data, palette), width, height, { palette, delay: 1000 / settings.gifRate })
    tell({ type: 'progress', value: done / count })
  }
  gif.finish()
  return {
    files: [new File([gif.bytes()], rename(file.name, 'gif'), { type: 'image/gif' })],
    note: length > LONGEST_GIF + 0.5 ? 'Only the first minute, since a longer GIF would be huge' : undefined,
  }
}

/** Turn the frames of a moving picture into a video. */
export async function filmFrames(frames: Iterable<Frame>, count: number, name: string, to: 'mp4' | 'webm', tell: Tell): Promise<File> {
  const { blob, target } = collect()
  const output = new Output({ format: OUTPUT[to]!.format(), target })
  let film: CanvasSource | undefined
  let [canvas, still]: (OffscreenCanvas | undefined)[] = []
  let time = 0
  let done = 0
  for (const frame of frames) {
    if (!canvas || !still || !film) {
      // Video needs an even number of pixels each way.
      const [width, height] = [frame.width + (frame.width % 2), frame.height + (frame.height % 2)]
      const codec = await getFirstEncodableVideoCodec(to === 'mp4' ? ['avc', 'hevc', 'vp9', 'av1'] : ['vp9', 'vp8', 'av1'], { width, height })
      if (!codec) throw new Problem('This browser can’t make videos of this size.')
      canvas = new OffscreenCanvas(width, height)
      still = new OffscreenCanvas(frame.width, frame.height)
      film = new CanvasSource(canvas, { codec, quality: new Quality('high') })
      output.addVideoTrack(film)
      await output.start()
    }
    still.getContext('2d')!.putImageData(new ImageData(frame.pixels, frame.width, frame.height), 0, 0)
    const ctx = canvas.getContext('2d')!
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(still, 0, 0, canvas.width, canvas.height)
    await film.add(time, frame.seconds)
    time += frame.seconds
    tell({ type: 'progress', value: ++done / count })
  }
  await output.finalize()
  return new File([blob()], name, { type: formatOf(to).mime })
}
