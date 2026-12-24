import { element, iconElement } from '@/shared/lib/build-element'
import type { IconData } from '@/shared/lib/icon'

const ImageOffIcon: IconData = {
  viewBox: '0 0 24 24',
  stroke: true,
  nodes: [
    ['line', { x1: '2', x2: '22', y1: '2', y2: '22' }],
    ['path', { d: 'M10.41 10.41a2 2 0 1 1-2.83-2.83' }],
    ['line', { x1: '13.5', x2: '6', y1: '13.5', y2: '21' }],
    ['line', { x1: '18', x2: '21', y1: '12', y2: '15' }],
    ['path', { d: 'M3.59 3.59A1.99 1.99 0 0 0 3 5v14a2 2 0 0 0 2 2h14c.55 0 1.052-.22 1.41-.59' }],
    ['path', { d: 'M21 15V5a2 2 0 0 0-2-2H9' }],
  ],
}

/** In pixels. A smaller box has no room for words, so they are left to screen readers. */
const ROOM = { width: 256, height: 128 }

/** Goes where an image would, in its size when that is known, so that the text around it stays put. */
export const missingImage = (image: HTMLImageElement) => {
  const [width, height] = [image.getAttribute('width'), image.getAttribute('height')]
  const isSmall = width !== null && height !== null && (Number(width) < ROOM.width || Number(height) < ROOM.height)
  const box = element(
    'span',
    { class: isSmall ? 'missing-image is-small' : 'missing-image' },
    iconElement(ImageOffIcon),
    element('span', {}, 'This image could not be loaded'),
    ...(image.alt === '' ? [] : [element('span', { class: 'missing-image-alt' }, image.alt)]),
  )
  if (width !== null && height !== null) {
    box.style.setProperty('--width', `${width}px`)
    box.style.aspectRatio = `${width} / ${height}`
  }
  return box
}
