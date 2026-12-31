import { beforeEach, expect, it } from 'vitest'
import { addFiles, chooseSetting, chooseTarget, moveUp, updateItem, useSwap } from './store'

const file = (name: string) => new File(['x'], name)
const items = () => useSwap.getState().items
beforeEach(() => useSwap.setState({ items: [], notice: null }))

it('starts over when a choice changes, and lets go of what is running', () => {
  addFiles([file('a.gif'), file('b.csv')])
  const [gif, table] = items()
  updateItem(gif.id, { status: 'working' })
  updateItem(table.id, { status: 'done' })
  chooseSetting('image', { side: 512 })
  expect(items().map((item) => item.status)).toEqual(['waiting', 'done'])
  // The run watches for its id, so an old result can't land on the new choice.
  expect(items()[0].id).not.toBe(gif.id)
  expect(items()[1].id).toBe(table.id)
})

it('drops video as a choice once a still picture joins', () => {
  addFiles([file('a.gif')])
  chooseTarget('image', 'mp4')
  updateItem(items()[0].id, { status: 'working' })
  addFiles([file('b.jpg')])
  expect(useSwap.getState().targets.image).toBe('jpg')
  expect(items().every((item) => item.status === 'waiting')).toBe(true)
})

it('says which file it can’t open', () => {
  addFiles([file('a.exe')])
  expect(items()).toEqual([])
  expect(useSwap.getState().notice).toContain('a.exe')
})

it('keeps what is done when pictures are to be joined', () => {
  addFiles([file('a.jpg'), file('b.jpg')])
  items().forEach(({ id }) => updateItem(id, { status: 'done' }))
  chooseSetting('image', { join: true })
  expect(items().every((item) => item.status === 'done')).toBe(true)
})

it('moves a file up among those of its kind', () => {
  addFiles([file('a.pdf'), file('b.csv'), file('c.pdf')])
  moveUp(items()[2].id)
  expect(items().map((item) => item.file.name)).toEqual(['c.pdf', 'b.csv', 'a.pdf'])
  moveUp(items()[0].id)
  expect(items()[0].file.name).toBe('c.pdf')
})
