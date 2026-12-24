/** Scripts written without spaces. The backend finds them anywhere, and other words by their start. */
const unspaced = ['Thai', 'Lao', 'Khmer', 'Myanmar', 'Han', 'Hiragana', 'Katakana']
  .map((script) => `\\p{Script=${script}}`)
  .join('')
const terms = new RegExp(`[${unspaced}]+|[^\\s${unspaced}]+`, 'gu')
const startsUnspaced = new RegExp(`^[${unspaced}]`, 'u')

const escaped = (term: string) => term.replace(/[\\^$.*+?()[\]{}|/]/g, '\\$&')

/** Cuts `text` at what was searched for. Every second part, from index 1, is a match. */
export const matchedParts = (text: string, query: string): ReadonlyArray<string> => {
  // The longest first, or a word that starts another would hide it.
  const patterns = [...(query.match(terms) ?? [])]
    .sort((a, b) => b.length - a.length)
    .map((term) =>
      startsUnspaced.test(term) ? escaped(term) : `(?<![\\p{L}\\p{N}])${escaped(term)}`,
    )
  return patterns.length === 0 ? [text] : text.split(new RegExp(`(${patterns.join('|')})`, 'giu'))
}
