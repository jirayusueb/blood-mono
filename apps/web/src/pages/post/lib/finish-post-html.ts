import { element, iconElement } from '@/shared/lib/build-element'
import {
  type CalloutKind,
  callouts,
  type CodeLanguage,
  codeLanguageOf,
  codeTheme,
  copyButton,
  drawDiagram,
  imageSizeOf,
  loadHighlighter,
} from '@/shared/lib/markdown'
import { textLang } from '@/shared/lib/text-lang'

/** How long the text may wait for the files that colour code and draw diagrams. */
const PATIENCE_MS = 1500

/** The post reads well enough without its decoration, so it doesn't wait for what fails or takes too long. */
const orGoOn = (work: Promise<void>) =>
  Promise.race([work, new Promise<void>((resolve) => setTimeout(resolve, PATIENCE_MS))]).catch(() => {})

const infoOf = (code: Element) => /(?:^|\s)language-(\S+)/.exec(code.className)?.[1]

const drawDiagrams = async (blocks: ReadonlyArray<HTMLElement>, idOf: (index: number) => string | undefined) => {
  for (const [index, code] of blocks.entries()) {
    try {
      const text = code.textContent.trim()
      // The editor reads the source when the drawing is copied into it.
      const drawing = element('div', { class: 'diagram', 'data-label': 'Diagram', 'data-source': text })
      drawing.innerHTML = await drawDiagram(code.textContent, idOf(index))
      // For those who can't see it, and those who want to copy it.
      const source = element(
        'details',
        { class: 'diagram-source' },
        element('summary', {}, 'Diagram as text'),
        element('pre', { 'data-label': 'Diagram as text' }, text),
      )
      ;(code.closest('.code-block') ?? code.parentElement)?.replaceWith(drawing, source)
    } catch {
      // A diagram with a mistake in it stays as the text its author wrote.
    }
  }
}

const colourCode = async (blocks: ReadonlyArray<HTMLElement>) => {
  const known = blocks.flatMap((code) => {
    const language = codeLanguageOf(infoOf(code))
    return language === undefined ? [] : [{ code, language }]
  })
  if (known.length === 0) return
  const highlighter = await loadHighlighter([...new Set<CodeLanguage>(known.map(({ language }) => language))])
  for (const { code, language } of known) {
    const coloured = element('template')
    coloured.innerHTML = highlighter.codeToHtml(code.textContent.replace(/\n$/, ''), {
      lang: language.id,
      theme: codeTheme,
    })
    code.replaceChildren(...(coloured.content.querySelector('code')?.childNodes ?? []))
  }
}

const decorate = (post: ParentNode, idOf: (index: number) => string | undefined = () => undefined) => {
  const plain = [...post.querySelectorAll<HTMLElement>('pre > code')].filter((code) => code.childElementCount === 0)
  const diagrams = plain.filter((code) => infoOf(code) === 'mermaid')
  return [drawDiagrams(diagrams, idOf), colourCode(plain.filter((code) => !diagrams.includes(code)))]
}

/** Adds, to a post already on the page, the colours and diagrams that came too late for `finishPostHtml`. */
export const finishLate = async (post: HTMLElement) => {
  await Promise.allSettled(decorate(post))
}

const frameCode = (code: HTMLElement) => {
  const pre = code.parentElement
  if (pre === null) return
  const info = infoOf(code)
  const frame = element(
    'div',
    { class: 'code-block' },
    element(
      'div',
      { class: 'code-block-bar' },
      element('span', {}, codeLanguageOf(info)?.label ?? info ?? 'Text'),
      copyButton(),
    ),
  )
  pre.dataset.label = 'Code'
  pre.replaceWith(frame)
  frame.append(pre)
}

const turnIntoCallout = (quote: Element) => {
  const first = quote.firstElementChild
  const opening = first?.firstChild
  if (first?.tagName !== 'P' || !(opening instanceof Text)) return
  const [marker, name] = /^\[!(\w+)\][ \t]*(?:\n|$)/.exec(opening.data) ?? []
  const kind = name?.toLowerCase()
  if (marker === undefined || kind === undefined || !Object.hasOwn(callouts, kind)) return
  const { icon, label } = callouts[kind as CalloutKind]
  opening.data = opening.data.slice(marker.length)
  if (first.textContent.trim() === '' && first.childElementCount === 0) first.remove()
  quote.replaceWith(
    element(
      'div',
      { class: 'callout', 'data-kind': kind, role: 'note', 'aria-label': label },
      element('p', { class: 'callout-title', 'aria-hidden': 'true' }, iconElement(icon), label),
      ...quote.childNodes,
    ),
  )
}

const sizeImage = (image: HTMLImageElement) => {
  const size = imageSizeOf(image.getAttribute('src') ?? '')
  if (size !== undefined) {
    image.setAttribute('width', size.width)
    image.setAttribute('height', size.height)
  }
  image.setAttribute('loading', 'lazy')
  image.setAttribute('decoding', 'async')
}

const makeEnlargeable = (image: HTMLImageElement) => {
  if (image.closest('a') !== null) return
  const button = element('button', {
    type: 'button',
    class: 'image-button',
    'aria-haspopup': 'dialog',
    'aria-label': image.alt === '' ? 'Enlarge image' : `Enlarge image: ${image.alt}`,
  })
  image.replaceWith(button)
  button.append(image)
}

/** Sets the words of a to-do beside its box, as in the editor. */
const layOutTask = (box: HTMLElement) => {
  const task = box.parentElement
  if (task?.tagName !== 'LI') return
  const words = element('div')
  words.append(...[...task.childNodes].filter((node) => node !== box))
  task.classList.add('task')
  task.append(words)
}

/** Gives headings the addresses that links to them have on GitHub, such as `#getting-started`. */
const nameHeadings = (headings: ReadonlyArray<HTMLElement>) => {
  const uses = new Map<string, number>()
  for (const heading of headings) {
    const words = heading.textContent.trim().toLowerCase()
    const name = words.replace(/[^\p{L}\p{M}\p{N}\s_-]/gu, '').replace(/\s/g, '-')
    if (name === '') continue
    const before = uses.get(name) ?? 0
    uses.set(name, before + 1)
    heading.id = before === 0 ? name : `${name}-${before}`
  }
}

/**
 * Adds to the backend's HTML what needs a browser: coloured code, drawn diagrams, callouts, image sizes. It is
 * done before the post is shown, so that nothing on the page changes afterwards, unless the files for it are slow.
 */
export const finishPostHtml = async (html: string) => {
  const post = element('template')
  post.innerHTML = html
  const all = <E extends HTMLElement>(selector: string) => [...post.content.querySelectorAll<E>(selector)]

  nameHeadings(all('h1, h2, h3, h4, h5, h6'))
  all('blockquote').forEach(turnIntoCallout)
  all<HTMLImageElement>('img').forEach(sizeImage)
  all<HTMLImageElement>('img').forEach(makeEnlargeable)
  // A paragraph that is only images takes the whole column, as they do in the editor.
  all('p').forEach((block) =>
    block.classList.toggle('picture', block.textContent.trim() === '' && block.querySelector('img') !== null),
  )
  // A post in English may quote Thai, and the other way round.
  for (const block of post.content.children) {
    const language = textLang(block.textContent)
    if (language !== undefined) block.setAttribute('lang', language)
  }
  all('table').forEach((table) => {
    const box = element('div', { class: 'scroll-box', 'data-label': 'Table' })
    table.replaceWith(box)
    box.append(table)
  })
  all('input[type=checkbox]').forEach((box) => {
    box.setAttribute('aria-label', 'Done')
    layOutTask(box)
  })

  // The same post must give the same HTML, or a refresh in the background would replace what is being read.
  await Promise.all(decorate(post.content, (index) => `post-diagram-${index}`).map(orGoOn))
  all('pre > code').forEach(frameCode)
  return post.innerHTML
}
