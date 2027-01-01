import { type JSONContent, type Mark, type MarkdownToken, markInputRule, type Node } from '@tiptap/core'
import { OrderedList, TaskItem, TaskList } from '@tiptap/extension-list'
import { Paragraph } from '@tiptap/extension-paragraph'
import { type EditorState, Plugin, type Transaction } from '@tiptap/pm/state'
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

const POINT_MARKERS = ['-', '*', '+']
const NUMBER_MARKERS = ['.', ')']
const markerOf = new WeakMap<JSONContent, string>()

/**
 * Two lists that follow each other are one list to readers, unless their markers differ. The markers of a list stand
 * at the start of a line; what is inside its points is indented.
 */
const apartFromPrevious = (
  list: string,
  node: JSONContent,
  previous: JSONContent | null | undefined,
  markers: ReadonlyArray<string>,
) => {
  const before = previous ? markerOf.get(previous) : undefined
  const marker = markers.find((one) => one !== before) ?? ''
  // One that isn't written divides nothing.
  const kept = list === '' ? before : marker
  if (kept !== undefined) markerOf.set(node, kept)
  if (markers === POINT_MARKERS) return list.replace(/^-(?= |$)/gm, marker)
  let number: number = node.attrs?.start ?? 1
  return list.replace(/^\d+\.(?= |$)/gm, () => `${number++}${marker}`)
}

export const OrderedListAsRead = OrderedList.extend({
  // Markdown has no letters for numbers.
  addAttributes() {
    const { type: _letters, ...attributes } = (this.parent?.() ?? {}) as Record<string, object>
    return attributes
  },
  // TipTap's own reader nests bullets that are indented by four spaces one level too deep.
  markdownTokenizer: { name: 'orderedList', level: 'block', start: () => -1, tokenize: () => undefined },
  // It also takes the Markdown in a point for plain text.
  parseMarkdown: (token, helpers) =>
    token.ordered === true
      ? helpers.createNode('orderedList', { start: token.start ?? 1 }, helpers.parseChildren(token.items ?? []))
      : [],
  renderMarkdown(node, helpers, context) {
    const list = this.parent?.(node, helpers, context) ?? ''
    const written = apartFromPrevious(list, node, context.previousNode, NUMBER_MARKERS)
    // Right under the text of a point, only a list that starts at 1 is a list to the backend.
    const isUnderText = context.parentType?.endsWith('Item') && context.previousNode?.type === 'paragraph'
    return isUnderText && node.attrs?.start !== 1 ? `\n${written}` : written
  },
  // `PasteMarkdown` does this, and reads what is in the points.
  addProseMirrorPlugins: () => [],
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

/** A heading in Markdown is one line, so a line break in it becomes a space. */
const headingsOnOneLine = (transactions: ReadonlyArray<Transaction>, _before: EditorState, state: EditorState) => {
  if (!transactions.some(({ docChanged }) => docChanged)) return null
  const { tr, schema } = state
  state.doc.descendants((node, position, parent) => {
    if (node.type.name === 'hardBreak' && parent?.type.name === 'heading')
      tr.replaceWith(position, position + 1, schema.text(' '))
  })
  return tr.docChanged ? tr : null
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
            return apartFromPrevious(list, node, context.previousNode, POINT_MARKERS)
          },
        })
      }
      // The backend ends the list at a table, and makes a heading of the text over a divider.
      if (extension.name === 'listItem') {
        return (extension as Node).extend({
          content:
            'paragraph (paragraph | bulletList | orderedList | taskList | codeBlock | image | blockquote | callout)*',
          // An empty point under another is written with a space that doesn't break.
          parseMarkdown(token, helpers) {
            const [first, ...inside] = token.tokens ?? []
            const isEmpty = /^\s*(?:&nbsp;|\u00a0)\s*$/.test(first?.text ?? '')
            if (!isEmpty) return this.parent?.(token, helpers) ?? []
            const blocks = (helpers.parseBlockChildren ?? helpers.parseChildren)(inside)
            return helpers.createNode('listItem', undefined, [helpers.createNode('paragraph'), ...blocks])
          },
        })
      }
      if (extension.name === 'blockquote') {
        return (extension as Node).extend({
          parseMarkdown: (token, helpers) => {
            const content = (helpers.parseBlockChildren ?? helpers.parseChildren)(token.tokens ?? [])
            return helpers.createNode(
              'blockquote',
              undefined,
              content.length ? content : [helpers.createNode('paragraph')],
            )
          },
        })
      }
      return extension.name === 'heading'
        ? (extension as Node).extend({
            addProseMirrorPlugins() {
              return [...(this.parent?.() ?? []), new Plugin({ appendTransaction: headingsOnOneLine })]
            },
            renderMarkdown: ({ attrs, content }) =>
              content === undefined ? '' : `${'#'.repeat(attrs?.level ?? 1)} ${inlineInMarkdown(content, ' ')}`,
          })
        : extension
    })
  },
})

/** Other blocks in a to-do cost it its box in Markdown. A text that has them is edited as Markdown. */
export const TaskItemOfText = TaskItem.extend({
  content: 'paragraph (paragraph | bulletList | orderedList | taskList)*',
})

/** Pages show a to-do as a point that holds a checkbox. The editor knows only its own. */
const withToDos = (html: string) => {
  if (!/\bcheckbox\b/i.test(html)) return html
  const { body } = new DOMParser().parseFromString(html, 'text/html')
  for (const list of body.querySelectorAll('ul, ol')) {
    const toDos = [...list.children].map((point) => {
      const box = point.querySelector<HTMLInputElement>('input[type=checkbox]')
      return box?.closest('li') === point ? { point, box } : undefined
    })
    if (toDos.length === 0 || !toDos.every((toDo) => toDo !== undefined)) continue
    const toDoList = body.ownerDocument.createElement('ul')
    toDoList.dataset.type = 'taskList'
    for (const { point, box } of toDos) {
      const toDo = body.ownerDocument.createElement('li')
      toDo.dataset.type = 'taskItem'
      toDo.dataset.checked = `${box.checked}`
      box.remove()
      // The editor reads the first `div` it finds, so all of it is in one.
      const text = body.ownerDocument.createElement('div')
      text.append(...point.childNodes)
      toDo.append(text)
      toDoList.append(toDo)
    }
    list.replaceWith(toDoList)
  }
  return body.innerHTML
}

/** An empty to-do at the end of a list is only where the cursor was left. Markdown would show its brackets. */
export const TaskListAsWritten = TaskList.extend({
  addProseMirrorPlugins: () => [new Plugin({ props: { transformPastedHTML: withToDos } })],
  renderMarkdown(node, helpers, context) {
    const content = node.content?.filter((task) =>
      (task.content ?? []).some((block) => block.type !== 'paragraph' || block.content?.length),
    )
    const list = content?.length ? (this.parent?.({ ...node, content }, helpers, context) ?? '') : ''
    return apartFromPrevious(list, node, context.previousNode, POINT_MARKERS)
  },
})
