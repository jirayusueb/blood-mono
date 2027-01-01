import { Marked, Tokenizer, type TokenizerObject, type Tokens } from 'marked'

const ADDRESS = /^(?:https?:\/\/|ftp:\/\/|www\.)/i

/** Whether the backend makes a link of an address that comes right after `before`. After a letter it doesn't. */
export const addressCanFollow = (before: string) => /(?:^|[\s(*_~"'])$/.test(before)

/** Takes the start of an address into the text before it, where `marked` would make a link of it. */
const withAddressAsText = <T extends Tokens.Generic>(token: T | undefined, source: string): T | undefined => {
  if (token === undefined || addressCanFollow(token.raw)) return token
  const [start] = ADDRESS.exec(source.slice(token.raw.length)) ?? []
  return start === undefined ? token : { ...token, raw: token.raw + start, text: token.text + start }
}

const LIST_UNDER_QUOTE = /\n(?= {0,3}(?:[-+*]|\d{1,9}[.)])[ \t])/

const BARE_MARKER = /^( {0,3}(?:[-+*]|\d{1,9}[.)]))[ \t]+(?=\n|$)/

const NUMBERS_IN_TEXT = /^[^\n]+(?:\n {0,3}(?!1[.)])\d{1,9}[.)][ \t][^\n]*)+/

/** Where `marked` reads Markdown in another way than the backend does. */
export const backendRules = {
  // The backend shows HTML as the text it is.
  html: () => undefined,
  tag: () => undefined,
  // `marked` takes the backtick after a tilde for text too, and so misses the code in "~`200 ms`".
  inlineText(source) {
    const [tildes] = /^~+(?=`)/.exec(source) ?? []
    if (tildes === undefined) return withAddressAsText(Tokenizer.prototype.inlineText.call(this, source), source)
    return { type: 'text', raw: tildes, text: tildes, escaped: false }
  },
  escape(source) {
    return withAddressAsText(Tokenizer.prototype.escape.call(this, source), source)
  },
  // `marked` takes a list that follows without a blank line into the quote.
  blockquote(source) {
    const end = LIST_UNDER_QUOTE.exec(source)?.index
    return Tokenizer.prototype.blockquote.call(this, end === undefined ? source : source.slice(0, end + 1))
  },
  // Right under the text of a point, `marked` starts a list at any number, and the backend only at 1.
  text(source) {
    const [written] = NUMBERS_IN_TEXT.exec(source) ?? []
    if (written === undefined) return Tokenizer.prototype.text.call(this, source)
    return { type: 'text', raw: written, text: written, tokens: this.lexer.inline(written), escaped: false }
  },
  // For `marked` a backtick on its own in the words of a link keeps it from being one.
  link(source) {
    const token = Tokenizer.prototype.link.call(this, source)
    const [words] = /^!?\[(?:\\.|[^\\[\]])*\]/s.exec(source) ?? []
    if (token !== undefined || words === undefined) return token
    const runs = source.match(/`+/g) ?? []
    const isAlone = (run: string) => runs.filter((other) => other === run).length === 1
    const escaped = words.replace(/\\.|`+/gs, (run) =>
      run.startsWith('`') && isAlone(run) ? run.replaceAll('`', '\\`') : run,
    )
    if (escaped === words) return undefined
    const link = Tokenizer.prototype.link.call(this, escaped + source.slice(words.length))
    return link && { ...link, raw: words + link.raw.slice(escaped.length) }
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

const withHtmlBlocks = new Marked({ tokenizer: { ...backendRules, html: () => false } })

/** Whether it has a block of HTML. The backend shows all of that as it is typed, and the editor the Markdown in it. */
export const hasHtmlBlock = (markdown: string) => {
  let isAny = false
  withHtmlBlocks.walkTokens(withHtmlBlocks.lexer(markdown), ({ type }) => {
    isAny ||= type === 'html'
  })
  return isAny
}

const STRAY =
  /(?<=^|\S)\*+|\*+(?=\S|$)|(?<![\p{L}\p{N}\s])_+|(?<![\p{L}\p{N}])_+(?=\S|$)|(?<=\S)_+(?![\p{L}\p{N}])|~~+/gu

/**
 * Whether asterisks, underscores or tildes are left over beside others that are read as marks. The backend may pair
 * those in another way than `marked` does.
 */
export const hasUnclearMarks = (markdown: string) => {
  const isUnclear = (tokens: ReadonlyArray<Tokens.Generic>): boolean => {
    let strays = 0
    let marks = 0
    const count = (pieces: ReadonlyArray<Tokens.Generic>) => {
      for (const piece of pieces) {
        if (piece.type === 'em' || piece.type === 'strong') marks += 1
        const isAddress = piece.type === 'link' && !piece.raw.startsWith('[')
        if (piece.type === 'text' && piece.tokens === undefined) strays += piece.raw.match(STRAY)?.length ?? 0
        else if (!isAddress) count(piece.tokens ?? [])
      }
    }
    count(tokens)
    return strays > 0 && strays + marks > 1
  }
  let isAny = false
  backend.walkTokens(backend.lexer(markdown), (token) => {
    const { type, tokens } = token as Tokens.Generic
    if (['paragraph', 'heading', 'text'].includes(type)) isAny ||= isUnclear(tokens ?? [])
    if (type === 'table') {
      const { header, rows } = token as Tokens.Table
      isAny ||= [header, ...rows].flat().some((cell) => isUnclear(cell.tokens))
    }
  })
  return isAny
}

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
