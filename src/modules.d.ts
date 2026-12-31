declare module 'gifenc' {
  type Palette = number[][]
  export function quantize(rgba: Uint8Array | Uint8ClampedArray, colors: number): Palette
  export function applyPalette(rgba: Uint8Array | Uint8ClampedArray, palette: Palette): Uint8Array
  export function GIFEncoder(): {
    writeFrame(index: Uint8Array, width: number, height: number, options: { palette: Palette; delay: number }): void
    finish(): void
    bytes(): Uint8Array<ArrayBuffer>
  }
}

declare module 'libarchive.js/src/webworker/wasm-gen/libarchive.js' {
  type Value = 'number' | 'string' | null
  type Module = {
    HEAPU8: Uint8Array
    HEAPU32: Uint32Array
    cwrap<T extends (...values: never[]) => unknown>(name: string, returns: Value, takes: Value[]): T
  }
  export default function open(options: { locateFile: () => string; print: (text: string) => void; printErr: (text: string) => void }): Promise<Module>
}
