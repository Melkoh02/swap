/*
 * Keeps a copy of the app so it opens without a connection. The build fills in
 * FILES, LARGE and VERSION (see vite.config.ts); each release gets a cache of its
 * own. The large files are the converters. They are kept from their first use on,
 * across releases, since their names change when they do.
 */
const FILES = ["assets/__vite-browser-external-BjvqTXtU.js","assets/browser-lNwCb0_6.js","assets/gifenc-B416xAVy.js","assets/hanken-grotesk-extra-wght-normal-D_Vf3x3I.woff2","assets/hanken-grotesk-latin-ext-wght-normal-CM0AwDrY.woff2","assets/hanken-grotesk-latin-wght-normal-BBq6WAQ2.woff2","assets/hanken-grotesk-vietnamese-wght-normal-pcuEjCY6.woff2","assets/image-BR6fsNVk.js","assets/index-BVFISSjQ.css","assets/index-CBuVaFpz.js","assets/rolldown-runtime-LCtuXGHF.js","assets/subtitles-DNWiOMTF.js","assets/table-D-4OfWqy.js","assets/text-Vpj5i0qp.js","assets/universal-CDx_K3J-.js","assets/web-worker-DskRbJT1.js","assets/worker-CSqwyLrF.js","favicon.svg","icon-192.png","icon-512.png","icon-apple.png","icon-maskable.png","manifest.webmanifest"]
const LARGE = ["assets/magick-DrGMOjvz.wasm","assets/media-BNVLTrvl.js","assets/mediabunny-aac-encoder-BUcVO6iA.js","assets/mediabunny-flac-encoder-sRabpV43.js","assets/mediabunny-mp3-encoder-DxRESmxy.js"]
const VERSION = "3ef34100c0b6"
const PREFIX = 'swap-'
const CACHE = PREFIX + VERSION
const CONVERTERS = 'converters'
const PAGE = './'
const PATIENCE = 3000

self.addEventListener('install', (event) => {
  event.waitUntil(store().then(() => self.skipWaiting()))
})

async function store() {
  const page = await fetch(PAGE, { cache: 'reload' })
  // Just after a release the server can still send the previous page. Try again on the next visit.
  const html = await page.clone().text()
  if (!page.ok || !FILES.filter((file) => /^assets\/index.*\.js$/.test(file)).some((file) => html.includes(file))) {
    throw new Error('The new version is not fully published yet')
  }
  const cache = await caches.open(CACHE)
  await cache.addAll(FILES.map((file) => new Request(file, { cache: file.startsWith('assets/') ? 'default' : 'reload' })))
  await cache.put(PAGE, page)
}

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const old = (await caches.keys()).filter((name) => name.startsWith(PREFIX) && name !== CACHE)
      await Promise.all(old.map((name) => caches.delete(name)))
      const converters = await caches.open(CONVERTERS)
      const unused = (await converters.keys()).filter(({ url }) => !LARGE.some((file) => url.endsWith(file)))
      await Promise.all(unused.map((request) => converters.delete(request)))
      await self.clients.claim()
    })(),
  )
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return
  event.respondWith(request.mode === 'navigate' ? openPage(request) : fromCache(request))
})

/** The newest page when online, the stored one when the network is missing or slow. */
async function openPage(request) {
  const stored = await (await caches.open(CACHE)).match(PAGE)
  if (!stored) return fetch(request)
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), PATIENCE)
  try {
    // Left to the browser, a redirect works even if the app has moved to another address.
    const fresh = await fetch(request.url, { signal: controller.signal, redirect: 'manual' })
    return fresh.ok || fresh.type === 'opaqueredirect' ? fresh : stored
  } catch {
    return stored
  } finally {
    clearTimeout(timer)
  }
}

async function fromCache(request) {
  // Files are stored without an Origin header but the page asks for some with one.
  const options = { ignoreVary: true }
  if (!LARGE.some((file) => request.url.endsWith(file))) return (await (await caches.open(CACHE)).match(request, options)) ?? fetch(request)
  const converters = await caches.open(CONVERTERS)
  const stored = await converters.match(request, options)
  if (stored) return stored
  const response = await fetch(request)
  // It still works if the device has no room to keep it.
  if (response.ok) converters.put(request, response.clone()).catch(() => {})
  return response
}
