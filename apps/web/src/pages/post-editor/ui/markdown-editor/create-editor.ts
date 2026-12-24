import { Editor } from '@tiptap/core'
import { TableKit } from '@tiptap/extension-table'
import { Placeholder } from '@tiptap/extensions'
import { Markdown } from '@tiptap/markdown'
import { reachesReaders } from './backend-markdown'
import { Callout } from './callout'
import { CodeBlockWithBar } from './code-block'
import { FormatMenu } from './format-menu'
import { ImageFromLink } from './image-from-link'
import {
  editorReader,
  OrderedListAsRead,
  ParagraphAsWritten,
  StarterKitAsWritten,
  TaskItemOfText,
  TaskListAsWritten,
} from './text-blocks'
import { PasteMarkdown } from './paste-markdown'
import { everyAddressReachesReaders, hasTheSameParts, readsTheSame, showsTheSame, tabsInCode } from './reads-the-same'
import { SlashMenu } from './slash-menu'
import { CellKeys, CellOfText, HeaderOfText } from './table-cells'
import { TableMenu } from './table-menu'

/** Whether the editor can show `markdown` and give it back without changing what a reader sees. */
export const keepsMeaning = (editor: Editor, markdown: string) => {
  try {
    // TipTap also takes what doesn't fit, and drops it later.
    editor.state.doc.check()
  } catch {
    return false
  }
  const written = editor.getMarkdown()
  return readsTheSame(markdown, written) && tabsInCode(markdown) <= tabsInCode(written)
}

/** Whether a reader will see what the editor shows. */
export const looksTheSameToReaders = (editor: Editor) => {
  try {
    const read = editor.schema.nodeFromJSON(editor.markdown?.parse(editor.getMarkdown()))
    const { doc } = editor.state
    return showsTheSame(doc, read) && hasTheSameParts(doc, editor.getMarkdown()) && everyAddressReachesReaders(doc)
  } catch {
    return false
  }
}

/** Writes Markdown as it will be read. Only import this file lazily: it brings TipTap with it. */
export const createMarkdownEditor = ({
  element,
  content,
  onChange,
}: {
  element: HTMLElement
  content: string
  onChange: (markdown: string) => void
}) =>
  new Editor({
    element,
    content,
    contentType: 'markdown',
    extensions: [
      StarterKitAsWritten.configure({
        paragraph: false,
        codeBlock: false,
        // Markdown has no underline.
        underline: false,
        orderedList: false,
        link: { openOnClick: false, defaultProtocol: 'https', isAllowedUri: reachesReaders },
        dropcursor: { color: 'var(--link)', width: 2 },
      }),
      ParagraphAsWritten,
      OrderedListAsRead,
      CodeBlockWithBar.configure({ enableTabIndentation: true, tabSize: 2 }),
      Callout,
      ImageFromLink,
      TaskListAsWritten,
      TaskItemOfText.configure({ nested: true }),
      TableKit.configure({ table: { renderWrapper: true }, tableCell: false, tableHeader: false }),
      CellOfText,
      HeaderOfText,
      CellKeys,
      Placeholder.configure({
        placeholder: ({ node }) =>
          node.type.name === 'heading'
            ? 'Heading'
            : node.type.name === 'paragraph'
              ? 'Write, or press / for blocks'
              : '',
      }),
      Markdown.configure({ marked: editorReader }),
      PasteMarkdown,
      SlashMenu,
      FormatMenu,
      TableMenu,
    ],
    editorProps: {
      attributes: {
        class: 'post-body',
        role: 'textbox',
        'aria-multiline': 'true',
        'aria-label': 'Content',
        'aria-keyshortcuts': 'Alt+F10',
        'aria-description': 'Alt and F10 go to the tools for a table or for selected text, and Escape comes back.',
      },
    },
    onUpdate: ({ editor }) => onChange(editor.getMarkdown().trim()),
  })
