import { Effect, Schema, Stream } from 'effect'
import { Mount } from 'effect/ui'
import { letKeyboardScroll } from '@/shared/lib/keyboard-scroll'
import { copyOnClick } from '@/shared/lib/markdown'
import { missingImage } from '@/shared/ui/missing-image'
import { finishLate } from '../lib/finish-post-html'
import { enlargeOnClick } from './enlarge-image'

/**
 * Fills an element with HTML, and tells when it is in. Effect UI has no other way to show ready-made HTML. Only pass
 * what the backend's `MarkdownRenderer` made: it is what keeps scripts out, nothing here does.
 */
export const ShowHtml = Mount.makeStream(
  'ShowHtml',
  { args: { html: Schema.String } },
  (node: HTMLElement, { html }, changes) =>
    Stream.unwrap(
      Effect.gen(function* () {
        const resized = yield* Effect.acquireRelease(
          Effect.sync(
            () =>
              new ResizeObserver((boxes) =>
                boxes.forEach(({ target }) => target instanceof HTMLElement && letKeyboardScroll(target)),
              ),
          ),
          (observer) => Effect.sync(() => observer.disconnect()),
        )
        const watchBoxes = () => {
          for (const box of node.querySelectorAll('pre, .scroll-box, .diagram')) resized.observe(box)
        }
        node.onclick = (event) => {
          copyOnClick(event)
          enlargeOnClick(event)
        }
        node.addEventListener(
          'error',
          ({ target }) => {
            if (target instanceof HTMLImageElement)
              (target.closest('.image-button') ?? target).replaceWith(missingImage(target))
          },
          { capture: true },
        )
        // An SVG may have no size of its own, and would take none on the page.
        node.addEventListener(
          'load',
          ({ target }) => {
            if (!(target instanceof HTMLImageElement) || target.hasAttribute('width')) return
            target.width = target.naturalWidth
            target.height = target.naturalHeight
          },
          { capture: true },
        )
        return Stream.concat(Stream.make({ html }), changes).pipe(
          Stream.mapEffect(({ html }) =>
            Effect.sync(() => {
              resized.disconnect()
              node.innerHTML = html
              watchBoxes()
              void finishLate(node).then(watchBoxes)
            }),
          ),
        )
      }),
    ),
)
