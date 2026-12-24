/** An address as Markdown writes it between round brackets. */
export const addressInMarkdown = (address: string) => {
  const isPlain = !/[\s<>]/.test(address) && address.split('(').length === address.split(')').length
  return isPlain ? address : `<${address.replace(/[<>\n]/g, encodeURIComponent)}>`
}

export const titleInMarkdown = (title: string | null | undefined) =>
  title ? ` "${title.replace(/["\\]/g, '\\$&')}"` : ''
