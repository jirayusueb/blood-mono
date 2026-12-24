import { element, iconElement } from '@/shared/lib/build-element'
import { XIcon } from '@/shared/lib/icons'
import { prefersStill } from '@/shared/lib/reduced-motion'

const motion = { duration: 240, easing: 'cubic-bezier(0.2, 0, 0, 1)', fill: 'both' } as const

const placedOver = (image: Element, place: Element) => {
  const from = image.getBoundingClientRect()
  const to = place.getBoundingClientRect()
  return `translate(${to.x - from.x}px, ${to.y - from.y}px) scale(${to.width / from.width}, ${to.height / from.height})`
}

const enlarge = (small: HTMLImageElement) => {
  const width = small.naturalWidth || small.width
  const height = small.naturalHeight || small.height
  const large = element('img', { src: small.currentSrc || small.src, alt: small.alt })
  large.style.setProperty('--width', `${width}`)
  large.style.setProperty('--ratio', `${width / height}`)
  const scrim = element('div', { class: 'image-scrim' })
  const close = element('button', { type: 'button', class: 'image-close', 'aria-label': 'Close' }, iconElement(XIcon))
  const dialog = element('dialog', { class: 'image-dialog', 'aria-label': small.alt || 'Image' }, scrim, large, close)
  // Inside the post, so that it goes away with it.
  small.closest('.post-body')?.append(dialog)

  let growing: ReadonlyArray<Animation> = []
  let isClosing = false
  const shrink = async () => {
    if (isClosing) return
    isClosing = true
    for (const animation of growing) animation.reverse()
    await Promise.allSettled(growing.map(({ finished }) => finished))
    dialog.close()
  }

  dialog.addEventListener('click', shrink)
  dialog.addEventListener('cancel', (event) => {
    event.preventDefault()
    shrink()
  })
  dialog.addEventListener('close', () => {
    small.style.opacity = ''
    dialog.remove()
  })
  dialog.showModal()
  small.style.opacity = '0'
  if (prefersStill()) return
  const appear = { opacity: [0, 1] }
  growing = [
    scrim.animate(appear, motion),
    close.animate(appear, motion),
    large.animate({ transform: [placedOver(large, small), 'none'] }, motion),
  ]
}

/** For a click anywhere in a post: shows the image that was hit as large as the screen allows. */
export const enlargeOnClick = ({ target }: MouseEvent) => {
  const image = target instanceof Element ? target.closest('.image-button')?.querySelector('img') : undefined
  if (image?.complete) enlarge(image)
}
