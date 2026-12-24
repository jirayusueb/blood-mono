import { element, iconElement } from '../build-element'
import { CheckIcon, CopyIcon } from '../icons'

const COPIED_MS = 1600
const COPY = 'Copy code'

export const copyButton = () =>
  element(
    'button',
    { type: 'button', class: 'code-block-action', 'data-copy': '', 'aria-label': COPY },
    iconElement(CopyIcon),
  )

let status: HTMLElement | undefined

/** Tells a screen reader, which may not notice that the button's name changed. */
const announce = (text: string) => {
  if (status === undefined) {
    status = element('p', { role: 'status', class: 'sr-only' })
    document.body.append(status)
  }
  status.textContent = ''
  // The same words twice, or in a region that has just been made, go unsaid.
  setTimeout(() => status?.replaceChildren(text), 50)
}

/** Without https there is no `clipboard` to call. As a promise, that fails like any other refusal. */
const copy = async (text: string) => navigator.clipboard.writeText(text)

/** For a click anywhere in a post or its editor: copies the code of the block whose `copyButton` was hit. */
export const copyOnClick = ({ target }: MouseEvent) => {
  const button = target instanceof Element ? target.closest('[data-copy]') : null
  const code = button?.closest('.code-block')?.querySelector('pre code')?.textContent
  if (!button || code === undefined || code === null) return
  const show = (icon: typeof CopyIcon, label: string) => {
    button.replaceChildren(iconElement(icon))
    button.setAttribute('aria-label', label)
  }
  copy(code).then(
    () => {
      show(CheckIcon, 'Copied')
      announce('Copied')
      setTimeout(() => show(CopyIcon, COPY), COPIED_MS)
    },
    () => {
      show(CopyIcon, 'Copy failed, select the code instead')
      announce('Copy failed, select the code instead')
    },
  )
}
