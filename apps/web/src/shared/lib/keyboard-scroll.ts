/**
 * A box that scrolls sideways needs the focus for the arrow keys to work, and only then. It is then named by its
 * `data-label`.
 */
export const letKeyboardScroll = (box: HTMLElement) => {
  if (box.scrollWidth > box.clientWidth) {
    box.setAttribute('tabindex', '0')
    box.setAttribute('role', 'group')
    box.setAttribute('aria-label', box.dataset.label ?? '')
  } else {
    box.removeAttribute('tabindex')
    box.removeAttribute('role')
    box.removeAttribute('aria-label')
  }
}
