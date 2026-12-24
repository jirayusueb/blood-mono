import type { Editor } from '@tiptap/core'
import { element } from '@/shared/lib/build-element'

/**
 * The buttons of a menu that floats beside the text. `menuKey` is the plugin that shows it. The buttons are reached
 * with Alt and F10, and Escape goes back to the text.
 */
export const floatingTools = (
  editor: Editor,
  menuKey: string,
  label: string,
  buttons: ReadonlyArray<HTMLButtonElement>,
) => {
  const tools = element('div', { role: 'toolbar', class: 'menu-tools', 'aria-label': label }, ...buttons)
  // A press would take the focus from the text, and with it the selection.
  tools.addEventListener('pointerdown', (event) => event.preventDefault())
  tools.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return
    event.preventDefault()
    editor.commands.focus()
  })
  /** The menu may still be waiting to show itself. */
  const showMenu = () => editor.view.dispatch(editor.state.tr.setMeta(menuKey, 'show'))
  const focusTools = () => {
    showMenu()
    buttons[0]?.focus()
  }
  return { tools, showMenu, focusTools }
}
