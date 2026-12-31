import { Problem } from './types'

/**
 * AIFF is the same sound as WAV with its bytes the other way around. Browsers
 * can't open it, so it is turned into WAV first.
 */
export function aiffToWav(bytes: Uint8Array): Blob {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const word = (at: number) => String.fromCharCode(...bytes.subarray(at, at + 4))
  if (word(0) !== 'FORM' || !/^AIF[FC]$/.test(word(8))) throw new Error('Not an AIFF file')
  let channels = 0
  let bits = 0
  let rate = 0
  let packing = 'NONE'
  let sound: Uint8Array | undefined
  for (let at = 12; at + 8 <= bytes.length;) {
    const size = view.getUint32(at + 4)
    const start = at + 8
    if (word(at) === 'COMM') {
      channels = view.getUint16(start)
      bits = view.getUint16(start + 6)
      // The rate is an 80-bit number. What is left of it after the first 32 bits is less than one.
      rate = Math.round(view.getUint32(start + 10) * 2 ** ((view.getUint16(start + 8) & 0x7fff) - 16383 - 31))
      if (word(8) === 'AIFC') packing = word(start + 18)
    }
    if (word(at) === 'SSND') sound = bytes.subarray(start + 8 + view.getUint32(start), start + size)
    at = start + size + (size % 2)
  }
  if (!channels || !rate || !sound) throw new Error('No sound in the file')
  const float = /^fl(32|64)$/i.test(packing)
  if (!float && !['NONE', 'twos', 'sowt', 'in24', 'in32'].includes(packing)) throw new Problem('The sound in this file is packed in a way Swap can’t open.')
  const width = Math.ceil(bits / 8)
  const data = sound.slice(0, sound.length - (sound.length % (width * channels)))
  if (width === 1) data.forEach((value, i) => { data[i] = value ^ 0x80 })
  else if (packing !== 'sowt') for (let i = 0; i < data.length; i += width) data.subarray(i, i + width).reverse()

  const head = new DataView(new ArrayBuffer(44))
  const letters = (at: number, text: string) => [...text].forEach((letter, i) => head.setUint8(at + i, letter.charCodeAt(0)))
  letters(0, 'RIFF')
  head.setUint32(4, 36 + data.length, true)
  letters(8, 'WAVEfmt ')
  head.setUint32(16, 16, true)
  head.setUint16(20, float ? 3 : 1, true)
  head.setUint16(22, channels, true)
  head.setUint32(24, rate, true)
  head.setUint32(28, rate * channels * width, true)
  head.setUint16(32, channels * width, true)
  head.setUint16(34, width * 8, true)
  letters(36, 'data')
  head.setUint32(40, data.length, true)
  return new Blob([head, data], { type: 'audio/wav' })
}
