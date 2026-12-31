import { expect, it } from 'vitest'
import { alone, rowsOf } from './preview'

it('reads a table to show it, whatever its fields hold', () => {
  expect(rowsOf('a,b\r\n"x, ""y""\nz",\r\n,2\r\n', 10)).toEqual([['a', 'b'], ['x, "y"\nz', ''], ['', '2']])
  expect(rowsOf('a\nb\nc\nd', 2)).toEqual([['a'], ['b'], ['c']])
  expect(rowsOf('', 10)).toEqual([])
})

it('lets a page that is shown load nothing', () => {
  const page = alone('<!doctype html>\n<html><img src="https://example.com/a.png">')
  // The rule only counts for what comes after it.
  expect(page.indexOf("default-src 'none'")).toBeLessThan(page.indexOf('<img'))
  expect(page).toMatch(/^<!doctype html>/)
})
