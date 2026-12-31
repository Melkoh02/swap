import {
  AlphaAction, ColorSpace, CompressionMethod, Density, ImageMagick, initializeImageMagick, MagickColors, MagickFormat, MagickReadSettings,
  type IMagickImage, type IMagickImageCollection,
} from '@imagemagick/magick-wasm'
import wasm from '@imagemagick/magick-wasm/magick.wasm?url'
import { formatOf, RAW, rename, type FormatId } from './formats'
import { Problem, type Job, type Result, type Settings, type Tell } from './types'

/** These can't be told apart by their first bytes, or look like a plain TIFF. */
const NEEDS_NAME: FormatId[] = ['tga', 'ico', ...RAW]
const NO_CLEAR_AREAS: FormatId[] = ['jpg', 'pdf']
/** These keep light as it is measured, not as it is seen. */
const LINEAR: FormatId[] = ['exr', 'hdr']
const MOVES: FormatId[] = ['gif', 'webp']

let ready: Promise<void> | undefined

export async function convertImage({ file, from, to, settings }: Job, tell: Tell): Promise<Result> {
  if (!ready) {
    tell({ type: 'step', text: 'Getting the picture converter…' })
    ready = initializeImageMagick(new URL(wasm, self.location.href))
  }
  await ready
  const bytes = new Uint8Array(await file.arrayBuffer())
  tell({ type: 'step', text: 'Converting…' })

  const reading = new MagickReadSettings()
  if (NEEDS_NAME.includes(from)) reading.format = formatOf(from).magick as MagickFormat
  // Otherwise photos straight from the sensor come out green or yellow.
  reading.setDefine('dng:use-camera-wb', 'true')

  return ImageMagick.readCollection(bytes, reading, async (images): Promise<Result> => {
    if (!images.length) throw new Error('No picture in the file')
    if (LINEAR.includes(from)) {
      for (const image of images) {
        // Going there and back also corrects what the file says about its brightness.
        image.colorSpace = ColorSpace.RGB
        image.colorSpace = ColorSpace.sRGB
      }
    }
    const save = (data: Uint8Array, number?: number) => new File([data.slice()], rename(file.name, to, number), { type: formatOf(to).mime })

    if (MOVES.includes(from) && images.length > 1) {
      if (MOVES.includes(to)) {
        const moving = writeMoving(images, to, settings, save)
        return { files: [moving], note: to === 'webp' && settings.most && moving.size > settings.most ? 'Bigger than you asked, since it moves' : undefined }
      }
      if (to === 'mp4' || to === 'webm') {
        images.coalesce()
        const { filmFrames } = await import('./media')
        return { files: [await filmFrames(frames(images), images.length, rename(file.name, to), to, tell)] }
      }
      return { files: [writeOne(images[0], to, settings, save)], note: `Only the first of ${images.length} frames, since ${formatOf(to).label} doesn’t move` }
    }
    if (to === 'mp4' || to === 'webm') throw new Problem('This picture doesn’t move, so it can’t become a video.')

    if (from === 'tiff' && images.length > 1) {
      if (to === 'tiff' || to === 'pdf') {
        for (const page of images) prepare(page, to, settings)
        return { files: [images.write(formatOf(to).magick as MagickFormat, save)] }
      }
      return { files: images.map((page, i) => writeOne(page, to, settings, (data) => save(data, i + 1))) }
    }
    // An icon holds the same picture in several sizes. Other files start with the one to show.
    const main = from === 'ico' ? images.reduce((best, image) => (image.width > best.width ? image : best)) : images[0]
    return { files: [writeOne(main, to, settings, save)] }
  })
}

function writeOne(image: IMagickImage, to: FormatId, settings: Settings, save: (data: Uint8Array) => File) {
  prepare(image, to, settings)
  const write = () => image.write(formatOf(to).magick as MagickFormat, save)
  const file = write()
  return settings.most && file.size > settings.most && (to === 'jpg' || to === 'webp') ? squeeze(image, settings, write) : file
}

/** Below this it is better to have fewer pixels. */
const LEAST_QUALITY = 40

/** The best quality that fits. If none does, the picture gets smaller too. */
function squeeze(image: IMagickImage, { quality, most }: Settings, write: () => File) {
  for (let turn = 0; ; turn++) {
    let low = Math.min(LEAST_QUALITY, quality)
    image.quality = low
    let best = write()
    if (best.size > most && turn < 6 && Math.min(image.width, image.height) > 16) {
      shrink(image, Math.floor(Math.max(image.width, image.height) * Math.min(0.9, Math.sqrt(most / best.size) * 0.97)))
      continue
    }
    if (best.size > most) throw new Problem('This picture can’t be made that small. Choose a bigger size.')
    let high = quality
    while (high - low > 3) {
      const middle = Math.round((low + high) / 2)
      image.quality = middle
      const next = write()
      if (next.size <= most) [low, best] = [middle, next]
      else high = middle
    }
    return best
  }
}

function writeMoving(images: IMagickImageCollection, to: FormatId, settings: Settings, save: (data: Uint8Array) => File) {
  // Frames may only hold what changed. They have to be whole to be resized.
  images.coalesce()
  for (const image of images) {
    shrink(image, settings.side)
    image.quality = settings.quality
  }
  if (to === 'gif') images.optimize()
  return images.write(formatOf(to).magick as MagickFormat, save)
}

/** Everything that has to happen to a picture before it fits the format. */
function prepare(image: IMagickImage, to: FormatId, settings: Settings) {
  image.autoOrient()
  if (image.colorSpace === ColorSpace.CMYK) image.colorSpace = ColorSpace.sRGB
  shrink(image, settings.side)
  if (NO_CLEAR_AREAS.includes(to) && image.hasAlpha) {
    image.backgroundColor = MagickColors.White
    image.alpha(AlphaAction.Remove)
  }
  if (settings.strip) {
    // The colour profile stays, or the colours of a phone's photo would change.
    for (const name of image.profileNames) if (name !== 'icc' && name !== 'icm') image.removeProfile(name)
    for (const name of image.attributeNames) if (/^(exif|xmp|iptc|comment|date|photoshop)/i.test(name)) image.removeAttribute(name)
  }
  image.quality = settings.quality
  if (to === 'avif') image.settings.setDefine('heic:speed', '7')
  if (to === 'jxl') image.settings.setDefine('jxl:effort', '4')
  if (to === 'ico') square(image)
  if (to === 'pdf') {
    image.settings.compression = CompressionMethod.JPEG
    // The long side of an A4 page, rather than one point for each pixel.
    image.density = new Density(Math.max(image.width, image.height) / 11.69)
  }
}

function shrink(image: IMagickImage, side: number) {
  const scale = side / Math.max(image.width, image.height)
  if (side && scale < 1) image.resize(Math.max(1, Math.round(image.width * scale)), Math.max(1, Math.round(image.height * scale)))
}

function square(image: IMagickImage) {
  shrink(image, 256)
  const side = Math.max(image.width, image.height)
  image.backgroundColor = MagickColors.Transparent
  image.alpha(AlphaAction.Set)
  image.extent(side, side, MagickColors.Transparent)
  image.settings.setDefine('icon:auto-resize', [256, 128, 64, 48, 32, 16].filter((size) => size <= side || size === 16).join())
}

export type Frame = { width: number; height: number; seconds: number; pixels: Uint8ClampedArray<ArrayBuffer> }

function* frames(images: IMagickImageCollection): Generator<Frame> {
  for (const image of images) {
    const pixels = image.getPixels((all) => all.toByteArray(0, 0, image.width, image.height, 'RGBA'))!
    // Browsers show frames without a time for a tenth of a second.
    const seconds = image.animationDelay / (image.animationTicksPerSecond || 100)
    yield { width: image.width, height: image.height, seconds: seconds > 0.011 ? seconds : 0.1, pixels: new Uint8ClampedArray(pixels) }
  }
}
