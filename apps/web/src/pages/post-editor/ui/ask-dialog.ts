import type { View } from 'effect/ui'
import type { Html } from 'effect/ui/html'

/** Asks before something is lost. The first of `actions` is the way back. */
export const AskDialog = <M>(
  h: Html.H<M>,
  {
    title,
    text,
    open,
    onCancel,
    actions,
  }: {
    title: string
    text: string
    open: boolean
    onCancel: M
    actions: ReadonlyArray<View.Content<M>>
  },
) =>
  h.dialog
    .class('ask-dialog')
    .attr('aria-label', title)
    .modal(open)
    .on('cancel', onCancel)
    .children(
      h.p.class('text-heading').children(title),
      h.p.class('text-muted-foreground mt-2').children(text),
      h.div.class('mt-6 flex flex-wrap gap-2').children(...actions),
    )
