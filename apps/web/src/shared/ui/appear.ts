import { Effect, Schema } from 'effect'
import { Mount } from 'effect/ui'
import { animate } from 'motion/mini'
import { prefersStill } from '@/shared/lib/reduced-motion'

const FADE_SECONDS = 0.24
const STEP_SECONDS = 0.025
const LAST_STEP = 8
/** How many items the backend sends at a time. */
const PAGE_SIZE = 20

/** The page itself is fading in then, and two fades at once look like a flicker. */
const isChangingPage = () =>
  CSS.supports('selector(:active-view-transition)') && document.documentElement.matches(':active-view-transition')

/**
 * Fades an element in when it is first shown; `step` is its place in a list. It never moves anything, so
 * nothing slides out from under a finger. It starts before the first paint, or the element would flash.
 */
export const Appear = Mount.make(
  'Appear',
  { args: { step: Schema.Number }, beforeCommit: true },
  (node: HTMLElement, { step }) =>
    Effect.sync(() => {
      if (prefersStill() || isChangingPage()) return
      animate(
        node,
        { opacity: [0, 1] },
        { duration: FADE_SECONDS, delay: Math.min(step % PAGE_SIZE, LAST_STEP) * STEP_SECONDS, ease: 'easeOut' },
      )
    }).pipe(Effect.andThen(Effect.never)),
)

/** Draws the highlight behind a found word from left to right, as a marker does. */
export const DrawMark = Mount.make('DrawMark', { args: {}, beforeCommit: true }, (node: HTMLElement) =>
  Effect.sync(() => {
    if (prefersStill()) return
    animate(node, { backgroundSize: ['0% 100%', '100% 100%'] }, { duration: 0.45, delay: 0.1, ease: [0.16, 1, 0.3, 1] })
  }).pipe(Effect.andThen(Effect.never)),
)
