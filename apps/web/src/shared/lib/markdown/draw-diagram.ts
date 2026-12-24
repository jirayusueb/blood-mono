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

/** What an author may set about it, which then stays as it is. */
const AUTHOR_SIZES = /leftPadding|sectionFontSize|useWidth/

/** Mermaid draws a long section name over the bars, so they start further right, in a chart that much wider. */
const withRoomForSections = (source: string) => {
  if (!/^\s*gantt\b/m.test(source) || AUTHOR_SIZES.test(source)) return source
  const names = [...source.matchAll(/^[ \t]*section[ \t]+(.+)$/gm)].flatMap(([, name = '']) => name.split(/<br\s*\/?>/))
  const pen = document.createElement('canvas').getContext('2d')
  if (names.length === 0 || pen === null) return source
  pen.font = `${SECTION_FONT_PIXELS}px ${getComputedStyle(document.body).fontFamily}`
  const widest = Math.max(...names.map((name) => pen.measureText(name.trim()).width))
  const leftPadding = Math.max(LEAST_SECTION_WIDTH, Math.ceil(widest) + 24)
  const useWidth = GANTT_WIDTH + leftPadding - LEAST_SECTION_WIDTH
  return `${source}\n%%{init: ${JSON.stringify({ gantt: { leftPadding, useWidth } })}}%%`
}

let drawn = 0

/** Smaller than this, as a part of its full size, its words can't be read, so it scrolls sideways instead. */
const LEAST_SCALE = 0.8

/**
 * Draws Mermaid's language as SVG, or fails with what is wrong in `source`. Only import it lazily. The same source
 * and `id` give the same SVG; no two on a page may share an `id`.
 */
export const drawDiagram = async (source: string, id = `diagram-${(drawn += 1)}`) => {
  const { svg } = await mermaid.render(id, withRoomForSections(source))
  return svg
    .replace(/^<svg [^>]*/, (root) => {
      // A picture hides what is in it, so one with links is a group.
      const role = svg.includes('<a ') ? root.replace('role="img"', 'role="group"') : root
      return /aria-label(ledby)?=/.test(role) ? role : role.replace('<svg ', '<svg aria-label="Diagram" ')
    })
    .replace(/max-width:([\d.]+)px/, (width, size) => `${width};min-width:${Math.round(Number(size) * LEAST_SCALE)}px`)
}
