import { Effect, Schema, Stream } from 'effect'
import { Mount } from 'effect/ui'
import { isFocusLost } from '@/shared/lib/hand-on-focus'

const nextFrame = Effect.callback<void>((resume) => {
  const frame = requestAnimationFrame(() => resume(Effect.void))
  return Effect.sync(() => cancelAnimationFrame(frame))
})

/** The link that was pressed is gone with its page. Without a new place for the focus, Tab would leave the site. */
export const FocusNewPage = Mount.makeStream(
  'FocusNewPage',
  { args: { path: Schema.String } },
  (main: HTMLElement, first, changes) => {
    let shown = first.path
    return changes.pipe(
      Stream.filter(({ path }) => path !== shown),
      Stream.mapEffect(({ path }) => {
        shown = path
        return Effect.andThen(
          nextFrame,
          Effect.sync(() => {
            if (!isFocusLost()) return
            // Only for now: a press on the text of a page shouldn't focus all of it.
            main.tabIndex = -1
            main.addEventListener('blur', () => main.removeAttribute('tabindex'), { once: true })
            main.focus({ preventScroll: true })
          }),
        )
      }),
      Stream.drain,
    )
  },
)
