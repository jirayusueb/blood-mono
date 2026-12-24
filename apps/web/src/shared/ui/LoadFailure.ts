import { Effect, Schema } from 'effect'
import { Command, Component, UiSchema } from 'effect/ui'
import { Html } from 'effect/ui/html'
import { PostsTag } from '@/shared/api'
import { SessionTag } from '@/shared/auth'
import { handOnFocus, isFocusLost } from '@/shared/lib/hand-on-focus'
import { Button } from './button'

const Message = UiSchema.TaggedEnum({ ClickedRetry: {}, AskedAgain: {} })

/** Its only work is what it invalidates: the queries on screen then load again. */
class LoadAgain extends Command.Service<LoadAgain>()('shared/LoadAgain', {
  success: Message,
  invalidates: () => [PostsTag, SessionTag],
}) {
  static readonly layer = this.toLayer(Effect.succeed(() => Effect.succeed(Message.AskedAgain())))
}

/** When trying again works, reading goes on from the page's heading, or typing in the field of the dialog it was in. */
const HandFocusToHeading = handOnFocus(
  'HandFocusToHeading',
  () => () =>
    requestAnimationFrame(() => {
      if (!isFocusLost()) return
      const field = document.querySelector<HTMLElement>('dialog[open] input')
      if (field !== null) return field.focus()
      const heading = document.querySelector<HTMLElement>('main h1')
      if (heading === null) return
      heading.tabIndex = -1
      heading.focus({ preventScroll: true })
    }),
)

/** In place of what could not be loaded, for a reason that may pass. */
export const LoadFailure = Html.component({
  name: 'LoadFailure',
  props: Schema.Struct({
    reason: Schema.String,
    isTrying: Schema.Boolean,
    isWholePage: Schema.optional(Schema.Boolean),
  }),
  model: Schema.Null,
  message: Message,
})
  .make({
    init: () => null,
    update: { ClickedRetry: ($) => $.run(LoadAgain.make()), AskedAgain: ($) => $.model },
    view: (h) =>
      h.div
        .attr('role', 'alert')
        .class('flex flex-col items-start gap-2')
        .onMount(HandFocusToHeading())
        .children(
          (h.props.isWholePage ? h.h1 : h.h2).class('text-heading').children('This could not be loaded'),
          h.p.class('text-muted-foreground').children(h.props.reason),
          h.div.class('mt-4').children(
            Button(h, {
              variant: 'outline',
              props: { disabled: h.props.isTrying, focusableWhenDisabled: true },
              onPress: Message.ClickedRetry(),
            }).children(h.props.isTrying ? 'Trying…' : 'Try again'),
          ),
        ),
  })
  .pipe(Component.provide(LoadAgain.layer))
