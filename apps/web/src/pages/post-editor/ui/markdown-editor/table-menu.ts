import { type Editor, Extension } from '@tiptap/core'
import { BubbleMenuPlugin } from '@tiptap/extension-bubble-menu'
import { element } from '@/shared/lib/build-element'
import { floatingTools } from './floating-tools'

const actions: ReadonlyArray<readonly [string, (editor: Editor) => void]> = [
  ['Add row', (editor) => editor.chain().focus().addRowAfter().run()],
  ['Add column', (editor) => editor.chain().focus().addColumnAfter().run()],
  ['Delete row', (editor) => editor.chain().focus().deleteRow().run()],
  ['Delete column', (editor) => editor.chain().focus().deleteColumn().run()],
  ['Delete table', (editor) => editor.chain().focus().deleteTable().run()],
]

const tableAround = (editor: Editor) => {
  const { node } = editor.view.domAtPos(editor.state.selection.from)
  return (node instanceof Element ? node : node.parentElement)?.closest('table') ?? null
}

const KEY = 'tableMenu'

/** Rows and columns, while the cursor is in a table. */
export const TableMenu = Extension.create<object, { focusTools: () => void }>({
  name: KEY,
  addStorage: () => ({ focusTools: () => {} }),

  addKeyboardShortcuts() {
    return {
      'Alt-F10': () => {
        if (!this.editor.state.selection.empty || !this.editor.isActive('table')) return false
        this.storage.focusTools()
        return true
      },
    }
  },
  addProseMirrorPlugins() {
    const { editor } = this
    const buttons = actions.map(([label, run]) => {
      const button = element('button', { type: 'button', class: 'menu-button' }, label)
      button.addEventListener('click', () => run(editor))
      return button
    })
    const { tools, focusTools } = floatingTools(editor, KEY, 'Table', buttons)
    tools.classList.add('editor-menu')
    this.storage.focusTools = focusTools
    return [
      BubbleMenuPlugin({
        pluginKey: KEY,
        editor,
        element: tools,
        updateDelay: 100,
        options: { placement: 'bottom-start', offset: 8 },
        getReferencedVirtualElement: () => tableAround(editor),
        shouldShow: ({ view, state }) =>
          (view.hasFocus() || tools.contains(document.activeElement)) &&
          state.selection.empty &&
          editor.isActive('table'),
      }),
    ]
  },
})
