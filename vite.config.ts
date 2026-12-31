import { createHash } from 'node:crypto'
import { readdirSync, readFileSync } from 'node:fs'
import react from '@vitejs/plugin-react'
import { defaultClientConditions, defineConfig, type Plugin } from 'vite'

/** Files over this many bytes are only kept once they have been used. */
const LARGE = 300_000
/** What only some PDFs need. There are many of these. */
const FOR_PDF = /\.(bcmap|pfb|ttf|wasm)$/

/** Writes sw.js with the list of built files, so the app opens without a connection. */
function offline(): Plugin {
  return {
    name: 'offline',
    apply: 'build',
    enforce: 'post',
    generateBundle(_, bundle) {
      const built = Object.values(bundle).filter((file) => file.fileName !== 'index.html')
      const large = built.filter((file) => (FOR_PDF.test(file.fileName) || (file.type === 'asset' ? file.source : file.code).length > LARGE) && !/assets\/index/.test(file.fileName)).map((file) => file.fileName).sort()
      const files = [...built.map((file) => file.fileName).filter((file) => !large.includes(file)), ...readdirSync('public')].sort()
      const worker = readFileSync('src/service-worker.js', 'utf8')
      const hash = createHash('sha256').update(worker).update(files.join()).update(large.join())
      for (const file of readdirSync('public')) hash.update(readFileSync(`public/${file}`))
      this.emitFile({
        type: 'asset',
        fileName: 'sw.js',
        source: worker
          .replace('__FILES__', () => JSON.stringify(files))
          .replace('__LARGE__', () => JSON.stringify(large))
          .replace('__VERSION__', () => JSON.stringify(hash.digest('hex').slice(0, 12))),
      })
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), offline()],
  base: './',
  // The converters run in a worker, where there is no page to use.
  resolve: { conditions: ['worker', ...defaultClientConditions] },
  build: { assetsInlineLimit: (file) => (FOR_PDF.test(file) ? false : undefined) },
  // The worker fetches each engine when it is needed.
  worker: { format: 'es' },
})
