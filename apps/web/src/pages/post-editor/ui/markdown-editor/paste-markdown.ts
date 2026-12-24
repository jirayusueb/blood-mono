import { type Editor, Extension } from '@tiptap/core'
import { Plugin, TextSelection } from '@tiptap/pm/state'
import { isInTable } from '@tiptap/pm/tables'
import { measureImage } from './image-from-link'
import { editorReader } from './text-blocks'

const IMAGE_LINK = /^https?:\/\/\S+\.(?:avif|gif|jpe?g|png|svg|webp)(?:\?\S*)?$/i

/** The lines of a pasted poem or address stay lines, where Markdown would run them together. */
const withLinesKept = (text: string) =>
  editorReader
    .lexer(text)
    .map(({ type, raw }) => (type === 'paragraph' ? raw.replace(/([^\s\\])[ \t]*\n(?=[ \t]*\S)/g, '$1  \n') : raw))
    .join('')

/** Turns the pasted link into its image, unless the link has been changed or removed since. */
const showImageOf = (editor: Editor, link: string, src: string) => {
  if (editor.isDestroyed) return
  const { doc, tr } = editor.state
  let found: { from: number; to: number } | undefined
  doc.descendants((node, position) => {
    if (node.text !== link || !node.marks.some(({ attrs }) => attrs.href === link)) return
    found = { from: position, to: position + node.nodeSize }
  })
  const image = editor.schema.nodes.image?.create({ src })
  if (found === undefined || image === undefined) return
  const { from, to } = found
  const { selection } = editor.state
  const wasInside = selection.from >= from && selection.to <= to
  // The text around the link becomes a paragraph on either side of the image.
  const around = tr.delete(from, to).doc.resolve(from)
  const isLast = around.parentOffset === around.parent.content.size
  // Under a heading, writing goes on in a paragraph.
  tr.split(from, 1, isLast ? [{ type: editor.schema.nodes.paragraph! }] : undefined)
  const place = tr.doc.resolve(from + 1)
  // In a to-do it stays a link.
  if (!place.parent.canReplaceWith(place.index(), place.index(), image.type)) return
  tr.insert(from + 1, image)
  if (wasInside) tr.setSelection(TextSelection.create(tr.doc, from + 1 + image.nodeSize + 1))
  const before = tr.doc.resolve(from - 1)
  if (
    before.nodeAfter?.isTextblock &&
    before.nodeAfter.childCount === 0 &&
    before.parent.canReplace(before.index(), before.index() + 1)
  ) {
    tr.delete(from - 1, from + 1)
  }
  editor.view.dispatch(tr)
}

/** Plain text that is pasted is read as Markdown, and a link to an image becomes the image. */
export const PasteMarkdown = Extension.create({
  name: 'pasteMarkdown',
  // Before the code block, which takes all that comes from VS Code.
  priority: 1000,
  addProseMirrorPlugins() {
    const { editor } = this
    return [
      new Plugin({
        props: {
          handlePaste: (_view, event) => {
            const pasted = event.clipboardData?.getData('text/plain') ?? ''
            const text = isInTable(editor.state) ? pasted.trim().replace(/\s*\n\s*/g, ' ') : pasted.trim()
            const html = event.clipboardData?.getData('text/html') ?? ''
            // A cell has room for one line, unless what is pasted are cells too.
            const isTooMuch = isInTable(editor.state) && /\n/.test(pasted.trim()) && !/<t[dr]\b/i.test(html)
            const isFromMarkdownFile = /"mode":"markdown"/.test(
              event.clipboardData?.getData('vscode-editor-data') ?? '',
            )
            const isPlain = html === '' || isTooMuch || isFromMarkdownFile
            if (text === '' || !isPlain || editor.isActive('codeBlock') || editor.isActive('code')) return false
            // A link pasted over words links them, which the link extension does.
            if (!editor.state.selection.empty && /^\S+$/.test(text)) return false
            if (IMAGE_LINK.test(text) && !isInTable(editor.state)) {
              measureImage(text).then(
                (src) => showImageOf(editor, text, src),
                () => {},
              )
              return editor.commands.insertContent({
                type: 'text',
                text,
                marks: [{ type: 'link', attrs: { href: text } }],
              })
            }
            const written = withLinesKept(text)
            const blocks = editor.markdown?.parse(written).content ?? []
            const [first] = blocks
            // Words go into the sentence they are pasted in.
            if (blocks.length === 1 && first?.type === 'paragraph' && first.content !== undefined) {
              const space = (around: string | undefined) => (around ? [{ type: 'text', text: ' ' }] : [])
              return editor.commands.insertContent([
                ...space(/^[ \t]+/.exec(pasted)?.[0]),
                ...first.content,
                ...space(/[ \t]+$/.exec(pasted)?.[0]),
              ])
            }
            if (isInTable(editor.state)) return editor.commands.insertContent({ type: 'text', text })
            return editor.commands.insertContent(written, { contentType: 'markdown' })
          },
        },
      }),
    ]
  },
})
