import { type ChainedCommands, type Editor, Extension } from '@tiptap/core'
import { isInTable } from '@tiptap/pm/tables'
import { Suggestion, type SuggestionOptions } from '@tiptap/suggestion'
import { element, iconElement } from '@/shared/lib/build-element'
import type { IconData } from '@/shared/lib/icon'
import { ImageIcon, InfoIcon, MinusIcon } from '@/shared/lib/icons'
import {
  CodeXmlIcon,
  Heading2Icon,
  Heading3Icon,
  ListIcon,
  ListOrderedIcon,
  ListTodoIcon,
  PilcrowIcon,
  TableIcon,
  TextQuoteIcon,
  WorkflowIcon,
} from '@/shared/lib/lucide-icons'

interface Block {
  readonly label: string
  /** What it is also searched by. */
  readonly words: string
  /** What to type to get it without the menu. */
  readonly typed?: string
  readonly icon: IconData
  /**
   * Where in a list it may be: as a point, or under the words of an ordinary one. Elsewhere it ends the list, or
   * readers would see the list broken.
   */
  readonly fitsIn?: 'lists' | 'points'
  /** It goes below what is there, which the others turn into themselves. */
  readonly goesBelow?: true
  readonly insert: (chain: ChainedCommands) => ChainedCommands
}

const FIRST_DIAGRAM = 'flowchart LR\n  A[Idea] --> B[Draft] --> C[Post]'

const blocks: ReadonlyArray<Block> = [
  { label: 'Text', words: 'paragraph plain', icon: PilcrowIcon, insert: (chain) => chain.setParagraph() },
  // The post's title is the first heading, so these start at the second.
  {
    label: 'Heading',
    words: 'h2 title',
    typed: '##',
    icon: Heading2Icon,
    insert: (chain) => chain.setHeading({ level: 2 }),
  },
  {
    label: 'Small heading',
    words: 'h3 title subheading',
    typed: '###',
    icon: Heading3Icon,
    insert: (chain) => chain.setHeading({ level: 3 }),
  },
  {
    label: 'Bulleted list',
    fitsIn: 'lists',
    words: 'unordered ul',
    typed: '-',
    icon: ListIcon,
    insert: (chain) => chain.toggleBulletList(),
  },
  {
    label: 'Numbered list',
    fitsIn: 'lists',
    words: 'ordered ol',
    typed: '1.',
    icon: ListOrderedIcon,
    insert: (chain) => chain.toggleOrderedList(),
  },
  {
    label: 'To-do list',
    fitsIn: 'lists',
    words: 'todo task checkbox checklist',
    typed: '[ ]',
    icon: ListTodoIcon,
    insert: (chain) => chain.toggleTaskList(),
  },
  {
    label: 'Code',
    words: 'block snippet syntax',
    typed: '```',
    icon: CodeXmlIcon,
    insert: (chain) => chain.setCodeBlock(),
  },
  {
    label: 'Diagram',
    fitsIn: 'points',
    goesBelow: true,
    words: 'mermaid flowchart sequence chart graph',
    icon: WorkflowIcon,
    insert: (chain) =>
      chain.insertContent({
        type: 'codeBlock',
        attrs: { language: 'mermaid' },
        content: [{ type: 'text', text: FIRST_DIAGRAM }],
      }),
  },
  {
    label: 'Table',
    goesBelow: true,
    words: 'grid rows columns',
    icon: TableIcon,
    insert: (chain) => chain.insertTable({ rows: 3, cols: 3, withHeaderRow: true }),
  },
  {
    label: 'Image',
    fitsIn: 'points',
    goesBelow: true,
    words: 'picture photo link',
    icon: ImageIcon,
    insert: (chain) => chain.insertContent({ type: 'image' }),
  },
  { label: 'Quote', words: 'blockquote', typed: '>', icon: TextQuoteIcon, insert: (chain) => chain.toggleBlockquote() },
  {
    label: 'Callout',
    words: 'note tip warning important caution admonition',
    icon: InfoIcon,
    insert: (chain) => chain.setCallout('note'),
  },
  {
    label: 'Divider',
    goesBelow: true,
    words: 'line rule separator hr',
    typed: '---',
    icon: MinusIcon,
    insert: (chain) => chain.setHorizontalRule(),
  },
]

/** Steps out of a list that has no place for `block`. */
const makeRoom = (editor: Editor, chain: ChainedCommands, { fitsIn, goesBelow }: Block, hasWords: boolean) => {
  const point = editor.isActive('taskItem') ? 'taskItem' : editor.isActive('listItem') ? 'listItem' : undefined
  if (point === undefined || fitsIn === 'lists') return chain
  if (point === 'listItem' && fitsIn === 'points' && hasWords) return chain
  return goesBelow && hasWords ? chain.splitListItem(point).clearNodes() : chain.clearNodes()
}

const matching = (query: string) => {
  const wanted = query.toLowerCase()
  return blocks.filter(
    ({ label, words }) =>
      `${label.toLowerCase()} ${words}`.split(' ').some((word) => word.startsWith(wanted)) ||
      label.toLowerCase().startsWith(wanted),
  )
}

const LIST_ID = 'editor-blocks'

type BlockListRenderer = NonNullable<SuggestionOptions<Block, Block>['render']>

/** The list itself. The focus stays in the text, whose keys move through it. */
const makeBlockList = (editor: Editor): ReturnType<BlockListRenderer> => {
  const list = element('div', {
    class: 'editor-menu slash-menu',
    role: 'listbox',
    id: LIST_ID,
    tabindex: '0',
    'aria-label': 'Blocks',
  })
  let shown: ReadonlyArray<Block> = []
  let at = 0
  let choose: (block: Block) => void = () => {}
  let unmount: (() => void) | undefined

  // Focus stays in the text, so a screen reader is told which block is on.
  const point = (index: number) => {
    at = index
    ;[...list.children].forEach((option, place) => option.setAttribute('aria-selected', `${place === at}`))
    list.children[at]?.scrollIntoView({ block: 'nearest' })
    const text = editor.view.dom
    if (shown.length === 0) {
      text.removeAttribute('aria-activedescendant')
      text.removeAttribute('aria-controls')
    } else {
      text.setAttribute('aria-activedescendant', `${LIST_ID}-${at}`)
      text.setAttribute('aria-controls', LIST_ID)
    }
  }
  const show = (items: ReadonlyArray<Block>) => {
    shown = items
    list.hidden = items.length === 0
    list.replaceChildren(
      ...items.map((block, index) => {
        const option = element(
          'div',
          { role: 'option', id: `${LIST_ID}-${index}` },
          iconElement(block.icon),
          element('span', {}, block.label),
          ...(block.typed === undefined ? [] : [element('kbd', {}, block.typed)]),
        )
        // A press would take the focus from the text, and with it the menu.
        option.addEventListener('pointerdown', (event) => event.preventDefault())
        option.addEventListener('pointermove', () => at !== index && point(index))
        option.addEventListener('click', () => choose(block))
        return option
      }),
    )
    point(0)
  }

  return {
    onStart: (props) => {
      choose = props.command
      show(props.items)
      unmount = props.mount(list)
    },
    onUpdate: (props) => {
      choose = props.command
      show(props.items)
    },
    onKeyDown: ({ event }) => {
      const block = shown[at]
      if (block === undefined) return false
      if (event.key === 'ArrowDown') point((at + 1) % shown.length)
      else if (event.key === 'ArrowUp') point((at - 1 + shown.length) % shown.length)
      else if (event.key === 'Enter' || event.key === 'Tab') choose(block)
      else return false
      return true
    },
    onExit: () => {
      unmount?.()
      list.remove()
      editor.view.dom.removeAttribute('aria-activedescendant')
      editor.view.dom.removeAttribute('aria-controls')
    },
  }
}

/** The menu of blocks that `/` opens. */
export const SlashMenu = Extension.create({
  name: 'slashMenu',
  addProseMirrorPlugins() {
    const { editor } = this
    return [
      Suggestion<Block, Block>({
        editor,
        char: '/',
        placement: 'bottom-start',
        allow: ({ state, range }) => !isInTable(state) && !state.doc.resolve(range.from).parent.type.spec.code,
        items: ({ query }) => matching(query),
        command: ({ editor, range, props: block }) => {
          const chain = editor.chain().focus().deleteRange(range)
          const hasWords = editor.state.doc.resolve(range.from).parentOffset > 0
          block.insert(makeRoom(editor, chain, block, hasWords)).run()
        },
        render: () => makeBlockList(editor),
      }),
    ]
  },
})
