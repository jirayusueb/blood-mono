import { type Mark, type MarkdownToken, markInputRule, type Node } from '@tiptap/core'
import { OrderedList, TaskItem, TaskList } from '@tiptap/extension-list'
import { Paragraph } from '@tiptap/extension-paragraph'
import StarterKit from '@tiptap/starter-kit'
import { Marked } from 'marked'
import { backendRules } from './backend-markdown'
import { inlineInMarkdown } from './inline-markdown'

/** The editor's reader of Markdown: the backend's rules, and what the editor's own blocks need. */
export const editorReader = new Marked({
  tokenizer: {
    ...backendRules,
    // A single line break in the source is a space to readers.
    inlineText(source) {
      const token = backendRules.inlineText.call(this, source)
      return token && { ...token, text: token.text.replace(/ *\n */g, ' ') }
    },
  },
}) as unknown as typeof import('marked').marked

const escapeLineStart = (line: string) =>
  line
    // Four spaces would make code of it, and readers never see fewer.
    .replace(/^[ \t]+/, '')
    .replace(/^(?=(?:#{1,6}|[-+])(?:\s|$))/, '\\')
    .replace(/^(\d{1,9})([.)])(?=\s|$)/, '$1\\$2')
    .replace(/^(?=(?:-{2,}|=+)\s*$)/, '\\')
    .replace(/^~~~/, '\\~~~')

/** Escapes "1. " or "# " at the start of a line, which would come back as a list or a heading. */
export const ParagraphAsWritten = Paragraph.extend({
  // An image is a block of its own in the editor. Left inside a paragraph, it would vanish with the next change there.
  parseMarkdown(token, helpers) {
    const pieces: Array<Array<MarkdownToken>> = [[]]
    for (const piece of token.tokens ?? []) {
      if (piece.type === 'image') pieces.push([piece], [])
      else pieces.at(-1)?.push(piece)
    }
    if (pieces.length === 1) return this.parent?.(token, helpers) ?? []
    return pieces.flatMap((tokens) => {
      if (tokens[0]?.type === 'image') return helpers.parseChildren(tokens)
      return tokens.every(({ raw }) => raw?.trim() === '')
        ? []
        : [helpers.createNode('paragraph', undefined, helpers.parseInline(tokens))]
    })
  },
  renderMarkdown(node, helpers, context) {
    if (!node.content?.length) return this.parent?.(node, helpers, context) ?? ''
    if (context.parentType === 'tableCell' || context.parentType === 'tableHeader')
      return inlineInMarkdown(node.content, ' ')
    return inlineInMarkdown(node.content).split('\n').map(escapeLineStart).join('\n')
  },
})

/** TipTap's own reader of numbered lists nests bullets that are indented by four spaces one level too deep. */
export const OrderedListAsRead = OrderedList.extend({
  markdownTokenizer: { name: 'orderedList', level: 'block', start: () => -1, tokenize: () => undefined },
})

// Typed with a space inside, as in "5 * 3 * 2", they are not marks in Markdown either.
const typedMark = (delimiter: string) => {
  const [character] = delimiter
  const mark = delimiter.replace(/\*/g, '\\*')
  return new RegExp(`(?:^|\\s)(${mark}((?![\\s${character}])[^${character}]*[^\\s${character}])${mark})$`)
}

const typedAs: Readonly<Record<string, ReadonlyArray<string>>> = {
  bold: ['**', '__'],
  italic: ['*', '_'],
  strike: ['~~'],
}

export const StarterKitAsWritten = StarterKit.extend({
  addExtensions() {
    return (this.parent?.() ?? []).map((extension) => {
      const delimiters = typedAs[extension.name]
      if (delimiters !== undefined) {
        return (extension as Mark).extend({
          addInputRules() {
            return delimiters.map((delimiter) => markInputRule({ find: typedMark(delimiter), type: this.type }))
          },
          addPasteRules: () => [],
        })
      }
      if (extension.name === 'bulletList') {
        return (extension as Node).extend({
          renderMarkdown(node, helpers, context) {
            const list = this.parent?.(node, helpers, context) ?? ''
            return context.previousNode?.type === 'taskList' ? withMarker('*', list) : list
          },
        })
      }
      // The backend ends the list at a table, and makes a heading of the text over a divider.
      if (extension.name === 'listItem') {
        return (extension as Node).extend({
          content:
            'paragraph (paragraph | bulletList | orderedList | taskList | codeBlock | image | blockquote | callout)*',
        })
      }
      return extension.name === 'heading'
        ? (extension as Node).extend({
            renderMarkdown: ({ attrs, content }) =>
              content === undefined ? '' : `${'#'.repeat(attrs?.level ?? 1)} ${inlineInMarkdown(content, ' ')}`,
          })
        : extension
    })
  },
})

/**
 * Two lists that follow each other are one list to readers, unless their markers differ. The markers of a list stand
 * at the start of a line; what is inside its points is indented.
 */
const withMarker = (marker: string, list: string) => list.replace(/^-(?= )/gm, marker)

/** Other blocks in a to-do cost it its box in Markdown. A text that has them is edited as Markdown. */
export const TaskItemOfText = TaskItem.extend({
  content: 'paragraph (paragraph | bulletList | orderedList | taskList)*',
})

/** An empty to-do at the end of a list is only where the cursor was left. Markdown would show its brackets. */
export const TaskListAsWritten = TaskList.extend({
  renderMarkdown(node, helpers, context) {
    const content = node.content?.filter((task) =>
      (task.content ?? []).some((block) => block.type !== 'paragraph' || block.content?.length),
    )
    if (!content?.length) return ''
    const list = this.parent?.({ ...node, content }, helpers, context) ?? ''
    return context.previousNode?.type === 'bulletList' ? withMarker('+', list) : list
  },
})
