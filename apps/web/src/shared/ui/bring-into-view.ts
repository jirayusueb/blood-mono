import { Effect } from 'effect'
import { Mount } from 'effect/ui'

/** For a message that shows after a press and may land below the edge of the screen. */
export const BringIntoView = Mount.make('BringIntoView', { args: {} }, (node: HTMLElement) =>
  Effect.sync(() => node.scrollIntoView({ block: 'nearest' })).pipe(Effect.andThen(Effect.never)),
)
