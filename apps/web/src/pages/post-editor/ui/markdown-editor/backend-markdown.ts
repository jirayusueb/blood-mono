import { Marked, Tokenizer, type TokenizerObject, type Tokens } from 'marked'

const BARE_MARKER = /^( {0,3}(?:[-+*]|\d{1,9}[.)]))[ \t]+(?=\n|$)/

/** Where `marked` reads Markdown in another way than the backend does. */
export const backendRules = {
  // The backend shows HTML as the text it is.
  html: () => undefined,
  tag: () => undefined,
  // `marked` takes the backtick after a tilde for text too, and so misses the code in "~`200 ms`".
  inlineText(source) {
    const [tildes] = /^~+(?=`)/.exec(source) ?? []
    if (tildes === undefined) return Tokenizer.prototype.inlineText.call(this, source)
    return { type: 'text', raw: tildes, text: tildes, escaped: false }
  },
  // `marked` sees no list in a first point that is empty but for a space.
  list(source) {
    const [written, marker] = BARE_MARKER.exec(source) ?? []
    if (written === undefined || marker === undefined) return Tokenizer.prototype.list.call(this, source)
    const token = Tokenizer.prototype.list.call(this, marker + source.slice(written.length)) as Tokens.List | undefined
    return token && { ...token, raw: written + token.raw.slice(marker.length) }
  },
} satisfies TokenizerObject

const backend = new Marked({ tokenizer: backendRules })

/** What readers get. The editor's own reader knows more than the backend, since TipTap teaches it. */
export const pageForReaders = (markdown: string) =>
  new DOMParser().parseFromString(backend.parse(markdown, { async: false }), 'text/html')

/** The backend leaves out links and images of any other kind, such as `tel:` and `file:`. */
export const reachesReaders = (address: string) => {
  // Browsers skip these characters, so they could hide a `javascript:`.
  const asOpened = address.replace(/^[\0-\x20]+|[\0-\x1f\x7f]/g, '')
  // To the backend this is a kind of address without a name, and it leaves it out.
  if (asOpened.startsWith(':')) return false
  const [, kind] = /^([a-z][a-z\d+.-]*):/i.exec(asOpened) ?? []
  return kind === undefined || ['http', 'https', 'mailto'].includes(kind.toLowerCase())
}
