import type { NodeViewRenderer } from '@tiptap/core'
import Image from '@tiptap/extension-image'
import { closeHistory } from '@tiptap/pm/history'
import { element } from '@/shared/lib/build-element'
import { imageSizeOf, withImageSize } from '@/shared/lib/markdown'
import { missingImage } from '@/shared/ui/missing-image'
import { addressInMarkdown, titleInMarkdown } from './markdown-address'

/** The size is asked of the picture itself, which also shows that the link works. */
export const measureImage = (link: string) =>
  new Promise<string>((resolve, reject) => {
    const picture = new globalThis.Image()
    picture.onload = () => resolve(withImageSize(link, picture.naturalWidth, picture.naturalHeight))
    picture.onerror = reject
    picture.src = link
  })

const isWebLink = (link: string) => /^https?:\/\/\S+$/i.test(link)

const NEEDS_WEB_LINK = 'Paste a link that starts with https://'
const NO_IMAGE = 'No image opened at that link.'

const makeImageForm = () => {
  const link = element('input', {
    type: 'url',
    inputmode: 'url',
    placeholder: 'https://…/photo.png',
    'aria-label': 'Link to the image',
    'data-slot': 'input',
  })
  const description = element('input', {
    type: 'text',
    placeholder: 'What it shows, for those who can’t see it',
    'aria-label': 'Description of the image',
    'data-slot': 'input',
  })
  const save = element('button', { type: 'button', class: 'menu-button is-main' })
  const cancel = element('button', { type: 'button', class: 'menu-button' }, 'Cancel')
  const problem = element('p', { role: 'status', class: 'text-meta text-destructive' })
  const form = element(
    'div',
    { class: 'image-form' },
    link,
    description,
    element('div', { class: 'image-form-actions' }, save, cancel),
    problem,
  )
  return { form, link, description, save, cancel, problem }
}

/** The image as readers see it, or the form that asks for its link. */
const showImage: NodeViewRenderer = ({ node, editor, getPos }) => {
  let current = node
  let beforeEdit = node.attrs
  /** Which press of the button counts: an earlier image that comes in late is no longer wanted. */
  let attempt = 0

  const { form, link, description, save, cancel, problem } = makeImageForm()
  const picture = element('img')
  const edit = element('button', { type: 'button', class: 'menu-button image-edit' }, 'Edit image')
  const dom = element('div', { class: 'image-block', contenteditable: 'false' }, picture, edit, form)

  let missing: HTMLElement | undefined
  picture.addEventListener('error', () => {
    missing?.remove()
    missing = missingImage(picture)
    missing.hidden = !form.hidden
    picture.hidden = true
    picture.after(missing)
  })

  const nextAttempt = () => {
    attempt += 1
    save.textContent = beforeEdit.src ? 'Save' : 'Add image'
  }

  const show = (isAsking: boolean) => {
    missing?.remove()
    picture.hidden = edit.hidden = isAsking
    form.hidden = !isAsking
    problem.textContent = ''
    const { src, alt, typed } = current.attrs
    if (isAsking) {
      link.value = src || typed
      description.value = alt ?? ''
      nextAttempt()
      return
    }
    const size = imageSizeOf(src)
    for (const side of ['width', 'height'] as const) {
      if (size === undefined) picture.removeAttribute(side)
      else picture.setAttribute(side, size[side])
    }
    picture.src = src
    picture.alt = alt ?? ''
  }

  /** What is typed is part of the post at once, so that saving the post saves it too. */
  const keep = (attrs: Record<string, unknown>) => {
    const position = getPos()
    if (position === undefined) return
    const kept = editor.state.tr.setNodeMarkup(position, undefined, { ...current.attrs, ...attrs })
    editor.view.dispatch(kept.setMeta('addToHistory', false))
  }

  const finish = async () => {
    const address = link.value.trim()
    // One that was there before is kept as it is, even if it can't be reached now.
    const isSame = address !== '' && address === beforeEdit.src
    if (!isSame && !isWebLink(address)) {
      problem.textContent = NEEDS_WEB_LINK
      link.focus()
      return
    }
    problem.textContent = ''
    nextAttempt()
    save.textContent = 'Loading…'
    const thisOne = attempt
    let src: string
    try {
      src = isSame ? address : await measureImage(address)
    } catch {
      if (thisOne !== attempt) return
      nextAttempt()
      problem.textContent = NO_IMAGE
      return
    }
    const position = getPos()
    if (thisOne !== attempt || position === undefined) return
    const alt = description.value.trim()
    const hadFocus = form.contains(document.activeElement)
    // What was typed isn't in the history. Going back first makes one step of it all.
    keep(beforeEdit)
    const added = editor.state.tr.setNodeMarkup(position, undefined, { ...current.attrs, src, alt, typed: '' })
    editor.view.dispatch(closeHistory(added))
    show(false)
    if (hadFocus) editor.commands.focus(position + current.nodeSize)
  }

  const giveUp = () => {
    nextAttempt()
    const position = getPos()
    if (position === undefined) return
    if (beforeEdit.src) {
      keep(beforeEdit)
      show(false)
      editor.commands.focus()
    } else {
      editor
        .chain()
        .deleteRange({ from: position, to: position + current.nodeSize })
        .focus()
        .run()
    }
  }

  link.addEventListener('input', () => {
    nextAttempt()
    const typed = link.value.trim()
    if (!beforeEdit.src) keep({ typed })
    else if (isWebLink(typed)) keep({ src: typed })
  })
  link.addEventListener('change', () => {
    const typed = link.value.trim()
    problem.textContent = typed === '' || isWebLink(typed) ? '' : NEEDS_WEB_LINK
  })
  description.addEventListener('input', () => keep({ alt: description.value.trim() }))
  save.addEventListener('click', () => void finish())
  cancel.addEventListener('click', giveUp)
  edit.addEventListener('click', () => {
    beforeEdit = current.attrs
    show(true)
    link.focus()
  })
  form.addEventListener('keydown', (event) => {
    if (event.isComposing) return
    if (event.key === 'Enter' && event.target instanceof HTMLInputElement) {
      // Or it would send the whole post.
      event.preventDefault()
      void finish()
    } else if (event.key === 'Escape') giveUp()
  })

  const isAsking = !node.attrs.src
  show(isAsking)
  if (isAsking) requestAnimationFrame(() => link.focus())

  return {
    dom,
    update: (next) => {
      if (next.type !== node.type) return false
      current = next
      // Undo can take the link away again.
      if (form.hidden && !next.attrs.src) beforeEdit = next.attrs
      // Redo brings an image back to a block that asks for one.
      const isBack = next.attrs.src && !beforeEdit.src
      if (form.hidden || isBack) show(!next.attrs.src)
      return true
    },
    stopEvent: ({ target }) => target instanceof Node && (form.contains(target) || edit.contains(target)),
    ignoreMutation: () => true,
    destroy: nextAttempt,
  }
}

/** An image is a link to one kept elsewhere. Without a link yet, the block asks for it. */
export const ImageFromLink = Image.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      /** The link so far, while the block still asks for it. */
      typed: { default: '', rendered: false },
    }
  },

  renderMarkdown({ attrs = {} }, _helpers, { parentType }) {
    const link = attrs.src || (isWebLink(attrs.typed ?? '') ? attrs.typed : '')
    if (!link) return ''
    // The Markdown reader leaves all other backslashes in a description as they are.
    const alt = (attrs.alt ?? '').replace(/[[\]]|(?<!\\)\\$/g, '\\$&')
    // Under the words of a point it needs a line between, or it would be read as one of the words.
    return `${parentType === 'listItem' ? '\n' : ''}![${alt}](${addressInMarkdown(link)}${titleInMarkdown(attrs.title)})`
  },

  addNodeView() {
    return showImage
  },
})
