import type { ZipInputFile } from 'fflate'

/**
 * A zip made piece by piece has each file's size after the file, not before. fflate
 * says so beside the file but not in the list at the end, and 7-Zip calls that an error.
 */
export function sizeAfter<T extends ZipInputFile>(entry: T): T {
  entry.flag = (entry.flag ?? 0) | 4
  return entry
}
