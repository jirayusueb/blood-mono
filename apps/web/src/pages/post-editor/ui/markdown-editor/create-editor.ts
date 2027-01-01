import { Editor } from '@tiptap/core'
import { TableKit } from '@tiptap/extension-table'
import { Placeholder } from '@tiptap/extensions'
import { Markdown } from '@tiptap/markdown'
import { NodeSelection, Selection } from '@tiptap/pm/state'
import { hasHtmlBlock, hasUnclearMarks, reachesReaders } from './backend-markdown'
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
import { CellKeys, CellOfText, HeaderOfText, TableAsWritten } from './table-cells'
import { TableMenu } from './table-menu'

/** Whether the editor can show `markdown` and give it back without changing what a reader sees. */
export const keepsMeaning = (editor: Editor, markdown: string) => {
  try {
    // TipTap also takes what doesn't fit, and drops it later.
    editor.state.doc.check()
  } catch {
    return false
  }
  if (hasUnclearMarks(markdown) || hasHtmlBlock(markdown)) return false
  const written = editor.getMarkdown()
  return readsTheSame(markdown, written) && tabsInCode(markdown) <= tabsInCode(written)
}

/** Whether a reader will see what the editor shows. */
export const looksTheSameToReaders = (editor: Editor) => {
  try {
    const written = editor.getMarkdown()
    const read = editor.schema.nodeFromJSON(editor.markdown?.parse(written))
    const { doc } = editor.state
    return (
      !hasUnclearMarks(written) &&
      showsTheSame(doc, read) &&
      hasTheSameParts(doc, written) &&
      everyAddressReachesReaders(doc)
    )
  } catch {
    return false
  }
}

/**
 * Makes a newly shown text ready to write in: with a paragraph after a last image, and the cursor in text. On an image
 * at the start, the first key would replace it.
 */
export const readyToWrite = (editor: Editor) => {
  const quietly = () => editor.state.tr.setMeta('addToHistory', false).setMeta('preventUpdate', true)
  // The last paragraph comes with any transaction.
  editor.view.dispatch(quietly())
  const inText = Selection.findFrom(editor.state.doc.resolve(0), 1, true)
  if (editor.state.selection instanceof NodeSelection && inText !== null)
    editor.view.dispatch(quietly().setSelection(inText))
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
      TableAsWritten.configure({ renderWrapper: true }),
      TableKit.configure({ table: false, tableCell: false, tableHeader: false }),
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
