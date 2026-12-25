import mermaid from 'mermaid'

const SECTION_FONT_PIXELS = 13
const LEAST_SECTION_WIDTH = 88
const GANTT_WIDTH = 720

// `strict` keeps scripts and event handlers out of the drawing. The colours are in `diagram.css`, so a drawing
// follows the reader's theme.
mermaid.initialize({
  securityLevel: 'strict',
  theme: 'base',
  gantt: {
    useWidth: GANTT_WIDTH,
    fontSize: 13,
    sectionFontSize: SECTION_FONT_PIXELS,
    axisFormat: '%d %b',
    barHeight: 26,
    barGap: 6,
    leftPadding: LEAST_SECTION_WIDTH,
  },
  timeline: { leftMargin: 50 },
})

/** As in `diagram.css`. */
const DATE_FONT_PIXELS = 12

/** What an author may set about it, which then stays as it is. */
const AUTHOR_SIZES = /leftPadding|sectionFontSize|useWidth/

const penFor = (pixels: number) => {
  const pen = document.createElement('canvas').getContext('2d')
  if (pen !== null) pen.font = `${pixels}px ${getComputedStyle(document.body).fontFamily}`
  return pen
}

/** Mermaid writes a date at every line of a Gantt chart, also when they run into each other. Such a line has none. */
const withoutCrowdedDates = (svg: string) => {
  const pen = penFor(DATE_FONT_PIXELS)
  let lineBefore = 0
  let free = 0
  return svg.replace(
    /(<g class="tick"[^>]*><line x1="([\d.]+)"[^>]*>(?:<\/line>)?<text[^>]*>)([^<]*)(?=<\/text>)/g,
    (whole, start: string, x: string, date: string) => {
      const line = Number(x)
      // Dates above the chart, which an author can ask for, start again from the left.
      if (line < lineBefore) free = 0
      lineBefore = line
      const half = (pen?.measureText(date).width ?? 0) / 2
      if (line - half < free) return start
      free = line + half + 8
      return whole
    },
  )
}

/** Mermaid draws a long section name over the bars, so they start further right, in a chart that much wider. */
const roomForSections = (source: string) => {
  if (!/^\s*gantt\b/m.test(source) || AUTHOR_SIZES.test(source)) return undefined
  const names = [...source.matchAll(/^[ \t]*section[ \t]+(.+)$/gm)].flatMap(([, name = '']) => name.split(/<br\s*\/?>/))
  const pen = penFor(SECTION_FONT_PIXELS)
  if (names.length === 0 || pen === null) return undefined
  const widest = Math.max(...names.map((name) => pen.measureText(name.trim()).width))
  const leftPadding = Math.max(LEAST_SECTION_WIDTH, Math.ceil(widest) + 24)
  return { leftPadding, useWidth: GANTT_WIDTH + leftPadding - LEAST_SECTION_WIDTH }
}

/**
 * The last settings win. A theme the author names would colour the shapes but not the words, which follow the
 * reader's theme, so it is put back.
 */
const withOurSettings = (source: string) =>
  `${source}\n%%{init: ${JSON.stringify({ theme: 'base', gantt: roomForSections(source) })}}%%`

let drawn = 0

/** Smaller than this, as a part of its full size, its words can't be read, so it scrolls sideways instead. */
const LEAST_SCALE = 0.8

/**
 * Draws Mermaid's language as SVG, or fails with what is wrong in `source`. Only import it lazily. The same source
 * and `id` give the same SVG; no two on a page may share an `id`.
 */
export const drawDiagram = async (source: string, id = `diagram-${(drawn += 1)}`) => {
  const { svg } = await mermaid.render(id, withOurSettings(source))
  return withoutCrowdedDates(svg)
    .replace(/^<svg [^>]*/, (root) => {
      // A picture hides what is in it, so one with links is a group.
      const role = svg.includes('<a ') ? root.replace('role="img"', 'role="group"') : root
      return /aria-label(ledby)?=/.test(role) ? role : role.replace('<svg ', '<svg aria-label="Diagram" ')
    })
    .replace(/max-width:([\d.]+)px/, (width, size) => `${width};min-width:${Math.round(Number(size) * LEAST_SCALE)}px`)
}
