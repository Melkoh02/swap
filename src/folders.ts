/** What the system puts in folders for itself. */
const HIDDEN = /^(\.|Thumbs\.db$|desktop\.ini$)/i

/** Every file that was dropped, those in folders too. */
export async function filesIn(dropped: DataTransfer): Promise<File[]> {
  const files = [...dropped.files]
  // The browser forgets these as soon as the drop is over, so they are all asked for at once.
  const entries = [...dropped.items].map((item) => (item.kind === 'file' ? item.webkitGetAsEntry?.() : null))
  if (!entries.some((entry) => entry?.isDirectory)) return files
  return (await Promise.all(entries.map((entry) => (entry ? walk(entry) : [])))).flat()
}

async function walk(entry: FileSystemEntry): Promise<File[]> {
  if (entry.isFile) return [await new Promise<File>((resolve, reject) => (entry as FileSystemFileEntry).file(resolve, reject))]
  const reader = (entry as FileSystemDirectoryEntry).createReader()
  const all: FileSystemEntry[] = []
  for (;;) {
    // It gives them a hundred at a time.
    const some = await new Promise<FileSystemEntry[]>((resolve, reject) => reader.readEntries(resolve, reject))
    if (!some.length) break
    all.push(...some)
  }
  const inside = all.filter(({ name }) => !HIDDEN.test(name)).sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }))
  return (await Promise.all(inside.map(walk))).flat()
}
