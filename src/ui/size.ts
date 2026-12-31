export function sizeText(bytes: number) {
  if (bytes < 1000) return `${bytes} B`
  const power = Math.min(3, Math.floor(Math.log10(bytes) / 3))
  const value = bytes / 1000 ** power
  return `${value >= 100 || power === 1 ? Math.round(value) : value.toFixed(1)} ${['B', 'KB', 'MB', 'GB'][power]}`
}
