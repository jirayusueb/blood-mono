import { Effect, type Scope } from 'effect'
import { Mount } from 'effect/ui'

const listen = <K extends keyof HTMLElementEventMap>(
  node: HTMLElement,
  type: K,
  listener: (event: HTMLElementEventMap[K]) => void,
): Effect.Effect<void, never, Scope.Scope> =>
  Effect.acquireRelease(
    Effect.sync(() => node.addEventListener(type, listener)),
    () => Effect.sync(() => node.removeEventListener(type, listener)),
  )

/**
 * Lets the up and down keys walk from the search field through the results. Enter in the field goes to the
 * first one, which on a phone also puts the keyboard away.
 */
export const SearchFocus = Mount.make('SearchFocus', { args: {} }, (node: HTMLElement) => {
  let leftForResult = false

  const move = (event: KeyboardEvent) => {
    // While Enter or an arrow picks a word in an input method, it isn't meant for us.
    if (event.isComposing) return
    const stops = [...node.querySelectorAll<HTMLElement>('input, li > a')]
    const at = stops.indexOf(document.activeElement as HTMLElement)
    const inField = at === 0
    const step = event.key === 'ArrowDown' || (event.key === 'Enter' && inField) ? 1 : event.key === 'ArrowUp' ? -1 : 0
    if (step === 0 || at === -1) return
    event.preventDefault()
    stops[at + step]?.focus()
  }

  return Effect.all([
    listen(node, 'keydown', move),
    listen(node, 'click', ({ target }) => {
      leftForResult = target instanceof Element && target.closest('li > a') !== null
    }),
    // A closed dialog hands focus back to the button that opened it, but a new page is read from its start.
    listen(node, 'close', () => {
      // Unless leaving asks something first, in a dialog of its own.
      const isAsked = document.querySelector('dialog[open]') !== null
      if (leftForResult && !isAsked && document.activeElement instanceof HTMLElement) document.activeElement.blur()
      leftForResult = false
    }),
  ]).pipe(Effect.andThen(Effect.never))
})
