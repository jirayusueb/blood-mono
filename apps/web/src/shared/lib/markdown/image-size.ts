/**
 * Markdown has no place for an image's size, and without it the text below jumps when the image arrives. So
 * the editor writes it at the end of the link, `photo.png#1200x800`, which servers never see and other
 * Markdown programs ignore.
 */
const SIZE = /#(\d{1,5})x(\d{1,5})$/

export const withImageSize = (link: string, width: number, height: number) =>
  // An SVG may have no size of its own, and a link that already ends in a name keeps it.
  width === 0 || height === 0 || link.includes('#') ? link : `${link}#${width}x${height}`

export const imageSizeOf = (link: string) => {
  const [, width, height] = SIZE.exec(link) ?? []
  return width === undefined || height === undefined ? undefined : { width, height }
}
