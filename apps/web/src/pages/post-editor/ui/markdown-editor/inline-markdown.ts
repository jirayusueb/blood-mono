import type { JSONContent } from '@tiptap/core'
import { addressCanFollow } from './backend-markdown'
import { addressInMarkdown, titleInMarkdown } from './markdown-address'

const DELIMITERS = { bold: '**', italic: '*', strike: '~~' } as const
type Mark = keyof typeof DELIMITERS
const MARKS = Object.keys(DELIMITERS) as ReadonlyArray<Mark>

/** A character with its marks, or something that stays in one piece, already `written` in Markdown. */
interface Piece {
  readonly text: string
  readonly written: string
  readonly marks: ReadonlySet<Mark>
}

const isSpace = (text: string | undefined) => text === undefined || /^\s/.test(text)
const isPunctuation = (text: string) => /^[\p{P}\p{S}]/u.test(text)

const isLetter = (text: string | undefined) => !isSpace(text) && !isPunctuation(text ?? '')

const escaped = (character: string) =>
  character === '<'
    ? '&lt;'
    : character === '>'
      ? '&gt;'
      : character === '&'
        ? '&amp;'
        : character.replace(/[\\`*_[\]~]/, '\\$&')

/** Backticks around code: more of them than follow each other anywhere in it. */
export const fenceFor = (code: string, atLeast: number) => {
  const runs = (code.match(/`+/g) ?? []).map(({ length }) => length + 1)
  return '`'.repeat(Math.max(atLeast, ...runs))
}

const codeInMarkdown = (code: string) => {
  const fence = fenceFor(code, 1)
  const pad = /^`|`$|^ .* $/.test(code) ? ' ' : ''
  return `${fence}${pad}${code}${pad}${fence}`
}

const markOf = (node: JSONContent, type: string) => node.marks?.find((mark) => mark.type === type)

/** What stands before the next piece in Markdown. Marks that end there leave an asterisk or a tilde. */
const endOf = (piece: Piece | undefined, before: string) => {
  if (piece === undefined) return before
  return piece.marks.size > 0 && isLetter(piece.text) ? '*' : piece.written
}

const piecesOf = (nodes: ReadonlyArray<JSONContent>, isLink: boolean, lineBreak: string, before: string) => {
  const pieces: Array<Piece> = []
  let code: { text: string; marks: ReadonlySet<Mark> } | undefined
  const endCode = () => {
    if (code !== undefined) pieces.push({ text: '`', written: codeInMarkdown(code.text), marks: code.marks })
    code = undefined
  }
  for (const node of nodes) {
    const marks = new Set(MARKS.filter((mark) => markOf(node, mark)))
    const text = node.text ?? ''
    if (markOf(node, 'code')) {
      // Two pieces of code that touch can only be written as one.
      code = {
        text: (code?.text ?? '') + text,
        marks: new Set([...marks].filter((mark) => code?.marks.has(mark) ?? true)),
      }
      continue
    }
    endCode()
    if (node.type === 'hardBreak') {
      pieces.push({ text: '\n', written: lineBreak, marks })
      continue
    }
    // An address on its own becomes a link by itself, but not with backslashes in it.
    for (const part of text.split(/(https?:\/\/[^\s<>]+)/)) {
      const isAddress =
        !isLink && marks.size === 0 && /^https?:\/\//.test(part) && addressCanFollow(endOf(pieces.at(-1), before))
      for (const character of part) {
        pieces.push({
          text: character,
          written: isAddress ? character : character === '\n' && lineBreak === ' ' ? ' ' : escaped(character),
          marks,
        })
      }
    }
  }
  endCode()
  return pieces
}

/**
 * Marks are opened and closed where Markdown reads them as marks. Beside a letter, `**` doesn't count next to
 * punctuation, so in Thai, which has no spaces between words, the quotes around bold words stay out of it: bold
 * “คำ” becomes “**คำ**”.
 */
const writeMarks = (all: ReadonlyArray<Piece>) => {
  const written: Array<{ text: string; isEnd?: boolean }> = []
  const mustStayOut = (inside: number, outside: number) => {
    const text = all[inside]?.text ?? ''
    const beside = all[outside]?.text
    return isSpace(text) || (isPunctuation(text) && !isSpace(beside) && !isPunctuation(beside ?? ''))
  }

  const write = (from: number, to: number, marks: ReadonlyArray<Mark>) => {
    let at = from
    while (at < to) {
      const endOf = (mark: Mark) => {
        let end = at
        while (end < to && all[end]?.marks.has(mark)) end += 1
        return end
      }
      const [longest] = marks.filter((mark) => endOf(mark) > at).sort((one, other) => endOf(other) - endOf(one))
      if (longest === undefined) {
        written.push({ text: all[at]?.written ?? '' })
        at += 1
        continue
      }
      const end = endOf(longest)
      const others = marks.filter((mark) => mark !== longest)
      let openAt = at
      let closeAt = end
      while (openAt < closeAt && mustStayOut(openAt, openAt - 1)) openAt += 1
      while (openAt < closeAt && mustStayOut(closeAt - 1, closeAt)) closeAt -= 1
      write(at, openAt, others)
      // Straight after another mark's end, both are read as one row of asterisks, which only letters can divide.
      const isDivided = isLetter(all[openAt - 1]?.text) && isLetter(all[openAt]?.text)
      const canMark = openAt < closeAt && (longest === 'strike' || !written.at(-1)?.isEnd || isDivided)
      if (canMark) written.push({ text: DELIMITERS[longest] })
      write(openAt, closeAt, others)
      if (canMark) written.push({ text: DELIMITERS[longest], isEnd: longest !== 'strike' })
      write(closeAt, end, others)
      at = end
    }
  }
  write(0, all.length, MARKS)
  return written.map(({ text }) => text).join('')
}

const isOnlyItsAddress = (words: ReadonlyArray<JSONContent>, href: unknown, title: unknown) => {
  const [word] = words
  return (
    words.length === 1 &&
    word?.marks?.length === 1 &&
    !title &&
    word.text === href &&
    /^https?:\/\/[^\s<>]+$/.test(word.text ?? '')
  )
}

/** The text of a paragraph, heading or cell. Where a line can't be broken, `lineBreak` is a space. */
export const inlineInMarkdown = (nodes: ReadonlyArray<JSONContent>, lineBreak = '  \n') => {
  let written = ''
  for (let at = 0; at < nodes.length;) {
    const link = markOf(nodes[at] ?? {}, 'link')
    const { href, title } = link?.attrs ?? {}
    let end = at + 1
    while (end < nodes.length) {
      const next = markOf(nodes[end] ?? {}, 'link')
      if (next?.attrs?.href !== href || next?.attrs?.title !== title) break
      end += 1
    }
    const words = nodes.slice(at, end)
    const text = writeMarks(piecesOf(words, link !== undefined, lineBreak, written))
    if (link === undefined) written += text
    else if (isOnlyItsAddress(words, href, title)) {
      const isApart = /(^|\s)$/.test(written) && /^(\s|$)/.test(nodes[end]?.text ?? '') && /[\p{L}\p{N}/]$/u.test(href)
      written += isApart ? href : `<${href}>`
    } else
      written = `${written.replace(/!$/, '\\!')}[${text}](${addressInMarkdown(href ?? '')}${titleInMarkdown(title)})`
    at = end
  }
  return written
}
