/*
 * Keeps a copy of the app so it opens without a connection. The build fills in
 * FILES, LARGE and VERSION (see vite.config.ts); each release gets a cache of its
 * own. The large files are the converters. They are kept from their first use on,
 * across releases, since their names change when they do.
 */
const FILES = ["assets/XMLParser-CToZ6IhD.js","assets/__vite-browser-external-Ddhxmm5N.js","assets/aiff-hax3pl6w.js","assets/archive-CcmSIFTh.js","assets/browser-CYu4DOmZ.js","assets/epub-B14iJMJY.js","assets/font-D6hW_J8Y.js","assets/gifenc-ChhQs8xL.js","assets/hanken-grotesk-extra-wght-normal-D_Vf3x3I.woff2","assets/hanken-grotesk-latin-ext-wght-normal-CM0AwDrY.woff2","assets/hanken-grotesk-latin-wght-normal-BBq6WAQ2.woff2","assets/hanken-grotesk-vietnamese-wght-normal-pcuEjCY6.woff2","assets/image-CcxzLyZ_.js","assets/index-C2MKZpjA.css","assets/index-CC9wPtQG.js","assets/lists-DLKWvh2j.js","assets/ods-D0DqEzpv.js","assets/office-0uATG171.js","assets/pictures-Dg_qckCN.js","assets/plain-BP06Speh.js","assets/rolldown-runtime-DdVsUV2k.js","assets/rtf-Ds7ydOjj.js","assets/subtitles-Bjqcw9KB.js","assets/table-BaIGAkfi.js","assets/text-Vpj5i0qp.js","assets/universal-LAdZ_Ge4.js","assets/web-worker-Bdb9IeU-.js","assets/worker-g9IXZ-pm.js","assets/write-word-CjJyRHGk.js","favicon.svg","icon-192.png","icon-512.png","icon-apple.png","icon-maskable.png","manifest.webmanifest"]
const LARGE = ["assets/78-EUC-H-Uf9aYsyl.bcmap","assets/78-EUC-V-ChJxef36.bcmap","assets/78-H-CSvm1opZ.bcmap","assets/78-RKSJ-H-34XPL1-s.bcmap","assets/78-RKSJ-V-CyaguwXf.bcmap","assets/78-V-CJGcNX1t.bcmap","assets/78ms-RKSJ-H-BuwLY695.bcmap","assets/78ms-RKSJ-V-4hl06FMz.bcmap","assets/83pv-RKSJ-H-DNQtuaxs.bcmap","assets/90ms-RKSJ-H-Bhsfh4Ys.bcmap","assets/90ms-RKSJ-V-BbstlayK.bcmap","assets/90msp-RKSJ-H-GTsoumJQ.bcmap","assets/90msp-RKSJ-V-BWep_0YK.bcmap","assets/90pv-RKSJ-H-DOcWKG7K.bcmap","assets/90pv-RKSJ-V-BuoQaCHG.bcmap","assets/Add-H-1H-FQZVX.bcmap","assets/Add-RKSJ-H-BpPRzomz.bcmap","assets/Add-RKSJ-V-C7YDsPzV.bcmap","assets/Add-V-CzFvKnCs.bcmap","assets/Adobe-CNS1-0-CfVBOElR.bcmap","assets/Adobe-CNS1-1-Cs9TI-Yv.bcmap","assets/Adobe-CNS1-2-D3SWzMKj.bcmap","assets/Adobe-CNS1-3-BNxX-hNa.bcmap","assets/Adobe-CNS1-4-uApBOf1n.bcmap","assets/Adobe-CNS1-5-BWUfkzOP.bcmap","assets/Adobe-CNS1-6-DfjBny4_.bcmap","assets/Adobe-CNS1-UCS2-fO900upv.bcmap","assets/Adobe-GB1-0-DCLN2jmY.bcmap","assets/Adobe-GB1-1-C_oGAEc2.bcmap","assets/Adobe-GB1-2-BT5g0uLo.bcmap","assets/Adobe-GB1-3-BWe_tZZF.bcmap","assets/Adobe-GB1-4-CYF1KDey.bcmap","assets/Adobe-GB1-5-B89PBerI.bcmap","assets/Adobe-GB1-UCS2-BA083yIo.bcmap","assets/Adobe-Japan1-0-7ueYY-cc.bcmap","assets/Adobe-Japan1-1-DymoVrld.bcmap","assets/Adobe-Japan1-2-WYxwCoVU.bcmap","assets/Adobe-Japan1-3-DU7EG9_k.bcmap","assets/Adobe-Japan1-4-CPqEnWe7.bcmap","assets/Adobe-Japan1-5-CyFviWdc.bcmap","assets/Adobe-Japan1-6-8p9YIft8.bcmap","assets/Adobe-Japan1-UCS2-BL-4M2vS.bcmap","assets/Adobe-Korea1-0-A0Ew6GJu.bcmap","assets/Adobe-Korea1-1-DFSgDZ4w.bcmap","assets/Adobe-Korea1-2-LZ89XEQ6.bcmap","assets/Adobe-Korea1-UCS2-BEQZuOdo.bcmap","assets/B5-H-Cw4_8on0.bcmap","assets/B5-V-3ShXAXP7.bcmap","assets/B5pc-H-BLVOWhvh.bcmap","assets/B5pc-V-1X0fY8mT.bcmap","assets/CNS-EUC-H-C1HifF4e.bcmap","assets/CNS-EUC-V-DYWNmJNX.bcmap","assets/CNS1-H-DAbVz1sI.bcmap","assets/CNS1-V-BUvSsmpl.bcmap","assets/CNS2-H-COHfjmw4.bcmap","assets/CNS2-V-DgHqi_gL.bcmap","assets/ETHK-B5-H-1MLb5v9x.bcmap","assets/ETHK-B5-V-DmzBBgI2.bcmap","assets/ETen-B5-H-BUa4x82H.bcmap","assets/ETen-B5-V-CyIout1L.bcmap","assets/ETenms-B5-H-DbS1LlRr.bcmap","assets/ETenms-B5-V-DsL3AkeM.bcmap","assets/EUC-H-D0J4HUB1.bcmap","assets/EUC-V-BQ9CW2K_.bcmap","assets/Ext-H-BSOXjlXj.bcmap","assets/Ext-RKSJ-H-DGTwwnmY.bcmap","assets/Ext-RKSJ-V-gySMsgy2.bcmap","assets/Ext-V-ByyLJMVu.bcmap","assets/FoxitDingbats-BaQLufoW.pfb","assets/FoxitFixed-Dyd5Nipw.pfb","assets/FoxitFixedBold-D5TuYRwj.pfb","assets/FoxitFixedBoldItalic-BqlXQ_Yv.pfb","assets/FoxitFixedItalic-DqjQkmbS.pfb","assets/FoxitSerif-qbgiDIe-.pfb","assets/FoxitSerifBold-DZZ4CclT.pfb","assets/FoxitSerifBoldItalic-DSQtwd_X.pfb","assets/FoxitSerifItalic-CQs5lx9Y.pfb","assets/FoxitSymbol-BVtbc20u.pfb","assets/GB-EUC-H-OgfW-rVY.bcmap","assets/GB-EUC-V-DUJE8ZfE.bcmap","assets/GB-H-CjAQlF1j.bcmap","assets/GB-V-DQcXdwec.bcmap","assets/GBK-EUC-H-CAORqCkf.bcmap","assets/GBK-EUC-V-bmo5E_xa.bcmap","assets/GBK2K-H-Cv55KPk8.bcmap","assets/GBK2K-V-VEqjiYVJ.bcmap","assets/GBKp-EUC-H-CElrnV5g.bcmap","assets/GBKp-EUC-V-FKuJrjD8.bcmap","assets/GBT-EUC-H-BTsQIL1M.bcmap","assets/GBT-EUC-V-CCaONgYB.bcmap","assets/GBT-H-DL9h-WkS.bcmap","assets/GBT-V-DVsZ47Yj.bcmap","assets/GBTpc-EUC-H-DnIh5WJ3.bcmap","assets/GBTpc-EUC-V-D_dpKF5g.bcmap","assets/GBpc-EUC-H-4mXfmDQd.bcmap","assets/GBpc-EUC-V-BNBtOgzw.bcmap","assets/H-BJYV6_el.bcmap","assets/HKdla-B5-H-Bg4tZIUs.bcmap","assets/HKdla-B5-V-CHovDFKh.bcmap","assets/HKdlb-B5-H-Bf7o2mkD.bcmap","assets/HKdlb-B5-V-CDfiFKye.bcmap","assets/HKgccs-B5-H-BSg_4Hb2.bcmap","assets/HKgccs-B5-V-Bb0FD7uo.bcmap","assets/HKm314-B5-H-CUeI2x46.bcmap","assets/HKm314-B5-V-BrK5Z_J-.bcmap","assets/HKm471-B5-H-B_3IWC_G.bcmap","assets/HKm471-B5-V-B7Ks-vkf.bcmap","assets/HKscs-B5-H-CXbBbq6g.bcmap","assets/HKscs-B5-V-CrljkNDo.bcmap","assets/Hankaku-SMDjWZXJ.bcmap","assets/Hiragana-Dy6yEHKG.bcmap","assets/KSC-EUC-H-CYoqfsaA.bcmap","assets/KSC-EUC-V-C8-Y2jkl.bcmap","assets/KSC-H-CUtFgdXl.bcmap","assets/KSC-Johab-H-CGtV3MPT.bcmap","assets/KSC-Johab-V-CWzqnmVV.bcmap","assets/KSC-V-CDXb0xyy.bcmap","assets/KSCms-UHC-H-i6eA63f9.bcmap","assets/KSCms-UHC-HW-H-lQjjyo98.bcmap","assets/KSCms-UHC-HW-V-DKemUgQi.bcmap","assets/KSCms-UHC-V-DaEePsjg.bcmap","assets/KSCpc-EUC-H-BxNLD7US.bcmap","assets/KSCpc-EUC-V-Bd6pD5ID.bcmap","assets/Katakana-DueN_6wN.bcmap","assets/LiberationSans-Bold-BPt4bU5Z.ttf","assets/LiberationSans-BoldItalic-Bj53-jFw.ttf","assets/LiberationSans-Italic-5QhGB3P9.ttf","assets/LiberationSans-Regular-cbskN6YR.ttf","assets/NWP-H-BSh0nlh5.bcmap","assets/NWP-V-DvbaGBQ0.bcmap","assets/RKSJ-H-CotmKIAY.bcmap","assets/RKSJ-V-CVQ5ujKs.bcmap","assets/Roman-CGyUGrKi.bcmap","assets/UniCNS-UCS2-H-DWzv8UhH.bcmap","assets/UniCNS-UCS2-V-CbsnO1ia.bcmap","assets/UniCNS-UTF16-H-Bw0JKgCq.bcmap","assets/UniCNS-UTF16-V-DoPO_42D.bcmap","assets/UniCNS-UTF32-H-IE_GrH2i.bcmap","assets/UniCNS-UTF32-V-DpuHKqNE.bcmap","assets/UniCNS-UTF8-H-BbLcFh6Q.bcmap","assets/UniCNS-UTF8-V-BD4cmnNX.bcmap","assets/UniGB-UCS2-H-D7xzRvZN.bcmap","assets/UniGB-UCS2-V-COOBrDBb.bcmap","assets/UniGB-UTF16-H-DKjbEwc0.bcmap","assets/UniGB-UTF16-V-E1RoE6KW.bcmap","assets/UniGB-UTF32-H-Behfouj5.bcmap","assets/UniGB-UTF32-V-BFm4myiz.bcmap","assets/UniGB-UTF8-H-EROft1ro.bcmap","assets/UniGB-UTF8-V-C8SGUjFI.bcmap","assets/UniJIS-UCS2-H-2DbZ0MaQ.bcmap","assets/UniJIS-UCS2-HW-H-BfJ3t__Z.bcmap","assets/UniJIS-UCS2-HW-V-BZyQaeYZ.bcmap","assets/UniJIS-UCS2-V-Cr3xs5m4.bcmap","assets/UniJIS-UTF16-H-BlDDPdCK.bcmap","assets/UniJIS-UTF16-V-DfK_Aqy1.bcmap","assets/UniJIS-UTF32-H-BIQPWkjv.bcmap","assets/UniJIS-UTF32-V-0rh54ED3.bcmap","assets/UniJIS-UTF8-H-CGusholx.bcmap","assets/UniJIS-UTF8-V-BGWFHinB.bcmap","assets/UniJIS2004-UTF16-H-KXixH-HI.bcmap","assets/UniJIS2004-UTF16-V-BSHgoaRy.bcmap","assets/UniJIS2004-UTF32-H-CXrD-9YE.bcmap","assets/UniJIS2004-UTF32-V-CH3k_ouF.bcmap","assets/UniJIS2004-UTF8-H-BkOctZjn.bcmap","assets/UniJIS2004-UTF8-V-D8AJhywu.bcmap","assets/UniJISPro-UCS2-HW-V-DLNkNO1x.bcmap","assets/UniJISPro-UCS2-V-BpvX7JBA.bcmap","assets/UniJISPro-UTF8-V-Db5K6XXE.bcmap","assets/UniJISX0213-UTF32-H-BavAhZjb.bcmap","assets/UniJISX0213-UTF32-V-Cz7JBDr9.bcmap","assets/UniJISX02132004-UTF32-H-DAH-AgUq.bcmap","assets/UniJISX02132004-UTF32-V-BqqDIAe5.bcmap","assets/UniKS-UCS2-H-YeUc7k1L.bcmap","assets/UniKS-UCS2-V-ahlksFWQ.bcmap","assets/UniKS-UTF16-H-B0dvB-Td.bcmap","assets/UniKS-UTF16-V-EgvK-6IG.bcmap","assets/UniKS-UTF32-H-olR_LtmR.bcmap","assets/UniKS-UTF32-V-CnOTbPsn.bcmap","assets/UniKS-UTF8-H-CbpebD-y.bcmap","assets/UniKS-UTF8-V-BIFFPWWm.bcmap","assets/V-BJkwLeFB.bcmap","assets/WP-Symbol-C3zzKJnO.bcmap","assets/dist-DoFEVukv.js","assets/document-BZ0X_xam.js","assets/es-C2RIBal2.js","assets/es-S6FLo1Dy.js","assets/jbig2-BUnLb-NU.wasm","assets/lib-CCcswoXs.js","assets/libarchive-DxGirPmi.wasm","assets/magick-DrGMOjvz.wasm","assets/media-Dbs-Pykl.js","assets/mediabunny-aac-encoder-BIxfbEUy.js","assets/mediabunny-flac-encoder-Bzz8MtGM.js","assets/mediabunny-mp3-encoder-DpmGmw_9.js","assets/openjpeg-HvMz5KIw.wasm","assets/pdf-KULoBZCe.js","assets/pdf.worker-FXiLTI5g.js","assets/qcms_bg-3PJi_GXR.wasm","assets/quickjs-eval-zJSp5SB4.wasm","assets/write-pdf-DYoXmulu.js"]
const VERSION = "bf06196ae3e3"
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
