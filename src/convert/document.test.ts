import { describe, expect, it } from 'vitest'
import { fromPlain, readMarkdown, readPage, titleOf, toTree, writeMarkdown, writePage } from './document'
import { readEpub, writeEpub } from './epub'
import { writePlain } from './plain'

const MARKDOWN = `# Tea & cake

Some **bold** and *slanted* [words](https://example.com/).

- one
- two
  1. deeper

> A quote

| Name | Price |
| :--- | ----: |
| Tea  |  3.50 |
`

describe('documents', () => {
  it('keeps Markdown the same through HTML', () => {
    const page = readPage(writePage(readMarkdown(MARKDOWN), 'Tea'))
    const [, , ...rest] = writeMarkdown(toTree(page)).split('\n')
    expect(rest.join('\n').replace(/^- (.*)\n\n/gm, '- $1\n').replace(/\n\n {2}1/, '\n  1')).toBe(MARKDOWN.split('\n').slice(2).join('\n'))
    expect(titleOf(page)).toBe('Tea & cake')
  })
  it('drops scripts and what is not shown', () => {
    const html = writePage(readPage('<title>x</title><style>p{}</style><p onclick="a()">Hi<script>alert(1)</script><a href="javascript:a()">there</a></p>'), '<x>')
    expect(html).toContain('<p>Hi<a>there</a></p>')
    expect(html).not.toMatch(/alert|javascript|onclick|p\{\}/)
    expect(html).toContain('<title>&lt;x&gt;</title>')
  })
  it('writes plain text without the marks', () => {
    expect(writePlain(toTree(readMarkdown(MARKDOWN)))).toBe('Tea & cake\n\nSome bold and slanted words.\n\n- one\n- two\n  1. deeper\n\n  A quote\n\nName\tPrice\nTea\t3.50\n')
    expect(writePlain(toTree(fromPlain('a\nb\n\n\n<c> *d*\n')))).toBe('a\nb\n\n<c> *d*\n')
  })
  it('makes a book and opens it again, with its pictures', () => {
    const picture = 'data:image/png;base64,iVBORw0KGgo='
    const book = writeEpub(readMarkdown(`${MARKDOWN}\n![Dot](${picture})\n\n# Two\n\nEnd`), 'Tea')
    const text = writeMarkdown(toTree(readEpub(book)))
    expect(text).toContain('# Tea & cake')
    expect(text).toContain(`![Dot](${picture})`)
    expect(text).toContain('# Two\n\nEnd')
  })
})
