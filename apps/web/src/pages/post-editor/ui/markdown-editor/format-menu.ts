import { type Editor, Extension, isTextSelection } from '@tiptap/core'
import { BubbleMenuPlugin } from '@tiptap/extension-bubble-menu'
import { AllSelection, type EditorState } from '@tiptap/pm/state'
import { element, iconElement } from '@/shared/lib/build-element'
import type { IconData } from '@/shared/lib/icon'
import { BoldIcon, ItalicIcon, LinkIcon } from '@/shared/lib/icons'
import { CodeIcon, StrikethroughIcon } from '@/shared/lib/lucide-icons'
import { floatingTools } from './floating-tools'

const marks: ReadonlyArray<{ mark: string; label: string; icon: IconData; toggle: (editor: Editor) => void }> = [
  { mark: 'bold', label: 'Bold', icon: BoldIcon, toggle: (editor) => editor.chain().focus().toggleBold().run() },
  {
    mark: 'italic',
    label: 'Italic',
    icon: ItalicIcon,
    toggle: (editor) => editor.chain().focus().toggleItalic().run(),
  },
  {
    mark: 'strike',
    label: 'Strikethrough',
    icon: StrikethroughIcon,
    toggle: (editor) => editor.chain().focus().toggleStrike().run(),
  },
  { mark: 'code', label: 'Code', icon: CodeIcon, toggle: (editor) => editor.chain().focus().toggleCode().run() },
]

const KEY = 'formatMenu'

/** Text is selected that can be formatted. Selecting everything isn't a text selection to ProseMirror. */
const canFormat = (editor: Editor, { selection, doc }: EditorState) =>
  (isTextSelection(selection) || selection instanceof AllSelection) &&
  doc.textBetween(selection.from, selection.to).length > 0 &&
  !editor.isActive('codeBlock')

const makeMenu = (editor: Editor) => {
  const buttons = marks.map(({ mark, label, icon, toggle }) => {
    const button = element(
      'button',
      { type: 'button', class: 'menu-button', 'aria-label': label, title: label },
      iconElement(icon),
    )
    button.addEventListener('click', () => toggle(editor))
    return { mark, button }
  })
  const openLink = element(
    'button',
    { type: 'button', class: 'menu-button', 'aria-label': 'Link', title: 'Link (⌘K)' },
    iconElement(LinkIcon),
  )
  const { tools, showMenu, focusTools } = floatingTools(editor, KEY, 'Format the selected text', [
    ...buttons.map(({ button }) => button),
    openLink,
  ])

  const address = element('input', {
    type: 'url',
    inputmode: 'url',
    placeholder: 'Paste a link',
    'aria-label': 'Link',
    'data-slot': 'input',
  })
  const save = element('button', { type: 'button', class: 'menu-button is-main' }, 'Save')
  const remove = element('button', { type: 'button', class: 'menu-button' }, 'Remove')
  const problem = element('p', { role: 'status', class: 'text-meta text-destructive not-empty:px-2 not-empty:py-1' })
  const linkForm = element('div', { class: 'menu-tools' }, address, save, remove)
  const menu = element('div', { class: 'editor-menu' }, tools, linkForm, problem)
  linkForm.hidden = true

  const askForLink = () => {
    // The menu shows a moment after the selection. The form must be there already, or the link is typed over the text.
    showMenu()
    tools.hidden = true
    linkForm.hidden = false
    address.value = editor.getAttributes('link').href ?? ''
    remove.hidden = !editor.isActive('link')
    address.focus()
    address.select()
  }
  const showTools = () => {
    tools.hidden = false
    linkForm.hidden = true
    problem.textContent = ''
  }
  const saveLink = () => {
    const written = address.value.trim()
    // Not a kind of address: `localhost:3000`.
    const hasPort = /^(?!tel:|sms:)[^/\s:]+:\d{1,5}(?:[/?#]|$)/i.test(written)
    const isWhole = !hasPort && /^(?:[a-z][a-z\d+.-]*:|[/#])/i.test(written)
    const isEmail = /^[^\s@/]+@[^\s@/]+$/.test(written)
    const href = isWhole ? written : `${isEmail ? 'mailto:' : 'https://'}${written}`
    if (written !== '' && !editor.can().setLink({ href })) {
      problem.textContent = 'That can’t be a link. Paste one like https://example.com'
      address.focus()
      return
    }
    const chain = editor.chain().focus().extendMarkRange('link')
    if (written === '') chain.unsetLink().run()
    else chain.setLink({ href }).run()
    showTools()
  }

  address.addEventListener('input', () => {
    problem.textContent = ''
  })
  openLink.addEventListener('click', askForLink)
  save.addEventListener('click', saveLink)
  remove.addEventListener('click', () => {
    editor.chain().focus().extendMarkRange('link').unsetLink().run()
    showTools()
  })
  linkForm.addEventListener('keydown', (event) => {
    if (event.isComposing || (event.key !== 'Enter' && event.key !== 'Escape')) return
    if (event.key === 'Enter' && event.target !== address) return
    event.preventDefault()
    if (event.key === 'Enter') saveLink()
    else {
      showTools()
      editor.commands.focus()
    }
  })

  const refresh = () => {
    for (const { mark, button } of buttons) button.setAttribute('aria-pressed', `${editor.isActive(mark)}`)
    openLink.setAttribute('aria-pressed', `${editor.isActive('link')}`)
  }
  refresh()
  return { menu, askForLink, focusTools, showTools, refresh }
}

/** What to do with selected text, shown beside it. */
export const FormatMenu = Extension.create<
  object,
  { askForLink: () => void; focusTools: () => void; refresh: () => void }
>({
  name: KEY,
  addStorage: () => ({ askForLink: () => {}, focusTools: () => {}, refresh: () => {} }),

  addKeyboardShortcuts() {
    return {
      'Mod-k': () => {
        if (this.editor.isActive('link')) this.editor.commands.extendMarkRange('link')
        if (!canFormat(this.editor, this.editor.state)) return false
        this.storage.askForLink()
        return true
      },
      'Alt-F10': () => {
        if (!canFormat(this.editor, this.editor.state)) return false
        this.storage.focusTools()
        return true
      },
    }
  },
  onTransaction() {
    this.storage.refresh()
  },
  addProseMirrorPlugins() {
    const { editor } = this
    const { menu, askForLink, focusTools, showTools, refresh } = makeMenu(editor)
    Object.assign(this.storage, { askForLink, focusTools, refresh })
    return [
      BubbleMenuPlugin({
        pluginKey: KEY,
        editor,
        element: menu,
        updateDelay: 100,
        options: {
          // A phone puts its own menu above the selection.
          placement: window.matchMedia('(pointer: coarse)').matches ? 'bottom-start' : 'top-start',
          offset: 8,
          onHide: showTools,
        },
        shouldShow: ({ view, state }) =>
          (view.hasFocus() || menu.contains(document.activeElement)) && canFormat(editor, state),
      }),
    ]
  },
})
