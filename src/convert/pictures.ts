import type { Image, Nodes, Root } from 'mdast'

export type Picture = { data: Uint8Array<ArrayBuffer>; url: string; type: 'png' | 'jpg'; width: number; height: number }

/**
 * The pictures inside a document, as PNG or JPG. Those on a website are left out:
 * fetching them would tell that site what is being read.
 */
export async function collectPictures(tree: Root) {
  const pictures = new Map<string, Picture>()
  const found: Image[] = []
  const look = (node: Nodes) => {
    if (node.type === 'image') found.push(node)
    if ('children' in node) node.children.forEach(look)
  }
  look(tree)
  for (const { url } of found) {
    if (!url.startsWith('data:') || pictures.has(url)) continue
    try {
      let blob = await (await fetch(url)).blob()
      const bitmap = await createImageBitmap(blob)
      const { width, height } = bitmap
      if (!['image/png', 'image/jpeg'].includes(blob.type)) {
        const canvas = new OffscreenCanvas(width, height)
        canvas.getContext('2d')!.drawImage(bitmap, 0, 0)
        blob = await canvas.convertToBlob()
      }
      bitmap.close()
      const data = new Uint8Array(await blob.arrayBuffer())
      const type = blob.type === 'image/png' ? 'png' : 'jpg'
      pictures.set(url, { data, type, width, height, url: `data:image/${type === 'png' ? 'png' : 'jpeg'};base64,${toBase64(data)}` })
    } catch {
      // A drawing no browser can show, such as Word's own EMF, is left out like the rest.
    }
  }
  return { pictures, missing: found.filter(({ url }) => !pictures.has(url)).length }
}

export function toBase64(data: Uint8Array) {
  let text = ''
  for (let i = 0; i < data.length; i += 0x8000) text += String.fromCharCode(...data.subarray(i, i + 0x8000))
  return btoa(text)
}
