import type { Node as Block } from '@tiptap/pm/model'
import { pageForReaders, reachesReaders } from './backend-markdown'

const MARKS = new Set(['EM', 'STRONG', 'DEL', 'CODE', 'A'])
const SAID = ['href', 'src', 'alt', 'title', 'align', 'start', 'class', 'checked']

type Piece = { readonly marks: string; text: string } | string

const BREAK = '|'

/** What a reader gets: the blocks, and the text in them with its marks, whichever way it was written. */
const readingOf = (markdown: string) => {
  const pieces: Array<Piece> = []
  const say = (marks: string, text: string) => {
    const last = pieces.at(-1)
    if (typeof last === 'object' && last.marks === marks) last.text += text
    else pieces.push({ marks, text })
  }
  const nameOf = (node: Element) => [node.tagName, ...SAID.map((name) => node.getAttribute(name) ?? '')].join(' ')

  const read = (parent: Node, marks: ReadonlyArray<string>) => {
    for (const node of parent.childNodes) {
      if (node instanceof Text) say([...marks].sort().join(), node.data)
      else if (!(node instanceof Element)) continue
      else if (MARKS.has(node.tagName) && parent.nodeName !== 'PRE') read(node, [...marks, nameOf(node)])
      else if (node.tagName === 'P') {
        pieces.push(BREAK)
        read(node, marks)
        pieces.push(BREAK)
      } else {
        pieces.push(`<${nameOf(node)}>`)
        read(node, marks)
        pieces.push(`</${node.tagName}>`)
      }
    }
  }
  read(pageForReaders(markdown).body, [])

  return (
    pieces
      .map((piece, at) => {
        if (typeof piece === 'string') return piece
        const spaced = piece.text.replace(/[ \t\n]+/g, ' ')
        // At the start of a block a space isn't seen, and in the editor an image is a block.
        const text = typeof pieces[at - 1] === 'object' ? spaced : spaced.trimStart()
        return text.trim() === '' ? text : `{${piece.marks}:${text}}`
      })
      .join('')
      // A callout's name is read in any case.
      .replace(/\[!\w+\]/g, (name) => name.toUpperCase())
      .replace(/ *([|<>{}]) */g, '$1')
      // Only a break between two texts is one: a list is as loose as its author likes.
      .replace(/\|+/g, BREAK)
      .replace(/(^|>)\|/g, '$1')
      .replace(/\|(<|$)/g, '$1')
  )
}

/** Whether two texts in Markdown look the same to a reader. */
export const readsTheSame = (one: string, other: string) => readingOf(one) === readingOf(other)

/** How many tabs the code in it has. `marked` turns those in a list into spaces, which some languages don't forgive. */
export const tabsInCode = (markdown: string) => {
  let fence: string | undefined
  let tabs = 0
  for (const line of markdown.split('\n')) {
    const [, mark] = /^[\s>]*(?:(?:[-+*]|\d{1,9}[.)])\s+)*(`{3,}|~{3,})/.exec(line) ?? []
    if (fence === undefined) {
      fence = mark
      // Code in a list may do without a fence.
      tabs += /^ +(\t+)/.exec(line)?.[1]?.length ?? 0
    } else if (mark?.startsWith(fence)) fence = undefined
    else tabs += line.split('\t').length - 1
  }
  return tabs
}

/** The text of a document with its marks and the blocks it is in. Marks on punctuation and spaces are left out. */
const shownIn = (doc: Block) => {
  const shown: Array<string> = []
  const show = (block: Block, around: string) => {
    if (block.isTextblock) {
      let text = ''
      block.forEach((node) => {
        // An address becomes a link by itself.
        const marks = node.marks
          .filter(({ attrs }) => attrs.href === undefined || !node.text?.startsWith('http'))
          .map(({ type, attrs }) => `${type.name}${attrs.href ?? ''}`)
          .sort()
          .join()
        for (const character of node.text ?? '') {
          if (/\s/.test(character)) continue
          text += /[\p{L}\p{N}]/u.test(character) ? `${character}${marks}` : character
        }
      })
      if (text !== '') shown.push(`${around} ${text}`)
    } else if (block.type.name === 'image') {
      // Without a link yet, it is only a question in the editor.
      const link = block.attrs.src || block.attrs.typed
      if (link) shown.push(`${around} ${link}`)
    } else if (block.isLeaf) shown.push(`${around} ${block.type.name}`)
    else
      block.forEach((inner, _offset, index) => {
        const number = block.attrs.start === undefined ? '' : ` ${block.attrs.start + index}`
        show(inner, `${around} ${inner.type.name}${number}`)
      })
  }
  show(doc, '')
  return shown.join('\n')
}

export const showsTheSame = (one: Block, other: Block) => shownIn(one) === shownIn(other)

/** Whether no link or image in it has an address that the backend leaves out. */
export const everyAddressReachesReaders = (doc: Block) => {
  let isAll = true
  doc.descendants(({ attrs, marks }) => {
    const addresses = [attrs.src, ...marks.map((mark) => mark.attrs.href)]
    isAll &&= addresses.every((address) => reachesReaders(address ?? ''))
  })
  return isAll
}

const PARTS: Readonly<Record<string, string>> = {
  taskItem: 'input',
  heading: 'h1, h2, h3, h4, h5, h6',
  horizontalRule: 'hr',
  codeBlock: 'pre',
  table: 'table',
}

/** Whether a reader gets as many to-dos, headings and so on. The editor's own reader is more lenient than the backend's. */
export const hasTheSameParts = (doc: Block, markdown: string) => {
  const read = pageForReaders(markdown)
  const counts = new Map<string, number>()
  doc.descendants(({ type, textContent }) => {
    // An empty to-do or heading isn't written.
    if (textContent !== '' || !['taskItem', 'heading'].includes(type.name))
      counts.set(type.name, (counts.get(type.name) ?? 0) + 1)
  })
  return Object.entries(PARTS).every(
    ([name, selector]) => read.querySelectorAll(selector).length === (counts.get(name) ?? 0),
  )
}
