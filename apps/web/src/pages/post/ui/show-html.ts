import { Effect, Schema, Stream } from 'effect'
import { Mount } from 'effect/ui'

/**
 * Fills an element with HTML. Effect UI has no other way to show ready-made HTML. Only pass what the
 * backend's `MarkdownRenderer` made: it is what keeps scripts out, nothing here does.
 */
export const ShowHtml = Mount.makeStream(
  'ShowHtml',
  { args: { html: Schema.String } },
  (node: HTMLElement, { html }, changes) =>
    Stream.concat(Stream.make({ html }), changes).pipe(
      Stream.tap(({ html }) =>
        Effect.sync(() => {
          node.innerHTML = html
        }),
      ),
      Stream.drain,
    ),
)
