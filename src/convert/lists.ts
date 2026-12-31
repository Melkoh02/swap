export type Point = { level: number; ordered: boolean; html: string }

/** Points under points, from a flat row of them. */
export function nest(points: Point[]) {
  let html = ''
  const open: string[] = []
  for (const { level, ordered, html: words } of points) {
    const tag = ordered ? 'ol' : 'ul'
    // A level that is skipped would leave a list with nothing in it.
    const depth = Math.min(level, open.length)
    while (open.length > depth + 1) html += `</li></${open.pop()}>`
    if (open.length === depth + 1) {
      html += '</li>'
      if (open[depth] !== tag) html += `</${open.pop()}>`
    }
    if (open.length === depth) {
      open.push(tag)
      html += `<${tag}>`
    }
    html += `<li>${words}`
  }
  return html + open.reverse().map((tag) => `</li></${tag}>`).join('')
}

/** Programs cut a bold sentence into many bold pieces. This puts them back together. */
export const joinRuns = (html: string) => ['del', 'em', 'strong'].reduce((text, tag) => text.replaceAll(`</${tag}><${tag}>`, ''), html.replace(/(<a href="[^"]*">)((?:(?!<\/?a[ >]).)*)<\/a>(?:\1((?:(?!<\/?a[ >]).)*)<\/a>)+/g, (whole, start: string) => `${start}${whole.replaceAll(start, '').replaceAll('</a>', '')}</a>`))
