import { Effect } from 'effect'
import { Mount } from 'effect/ui'

export const isFocusLost = () => document.activeElement === document.body

/**
 * For an element that goes once it has done its work, and would take the focus with it. `prepare` sees it on the page
 * and answers with what to do when it is gone and had the focus.
 */
export const handOnFocus = (name: string, prepare: (node: HTMLElement) => () => void) =>
  Mount.make(name, { args: {} }, (node: HTMLElement) =>
    Effect.acquireRelease(
      Effect.sync(() => {
        const handOn = prepare(node)
        let hasFocus = false
        node.addEventListener('focusin', () => {
          hasFocus = true
        })
        node.addEventListener('focusout', ({ relatedTarget }) => {
          // Without a new place for the focus, the element itself is going, or the window is.
          if (relatedTarget !== null) hasFocus = false
        })
        return () => {
          if (hasFocus) handOn()
        }
      }),
      (leave) => Effect.sync(leave),
    ).pipe(Effect.andThen(Effect.never)),
  )
