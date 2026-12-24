import { element } from '@/shared/lib/build-element'

// `Segmenter` also finds the words of Thai, which has no spaces between them.
const words = new Intl.Segmenter(['en', 'th'], { granularity: 'word' })
const WORDS_A_MINUTE = 200

/** Whole minutes, one at least, for the backend's HTML of a post. A diagram's source is not read. */
export const readingMinutes = (html: string) => {
  const post = element('template')
  post.innerHTML = html
  post.content.querySelectorAll('.language-mermaid').forEach((source) => source.remove())
  let count = 0
  for (const { isWordLike } of words.segment(post.content.textContent)) if (isWordLike) count += 1
  return Math.max(1, Math.round(count / WORDS_A_MINUTE))
}
