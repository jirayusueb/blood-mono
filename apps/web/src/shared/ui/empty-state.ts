import type { View } from 'effect/ui'
import type { Html } from 'effect/ui/html'
import { Appear } from './appear'

/** What to show where there is nothing: what is missing, and what to do about it. */
export const EmptyState = <M>(
  h: Html.H<M>,
  { title, text, action }: { title: string; text: string; action?: View.Content<M> },
) =>
  h.div
    .class('flex flex-col items-start gap-2')
    .onMount(Appear({ step: 0 }))
    .children(
      h.p.class('text-heading').children(title),
      h.p.class('text-muted-foreground').children(text),
      action !== undefined && h.div.class('mt-4').children(action),
    )

/** The same for a whole page, where the title is the page's heading. */
export const EmptyPage = <M>(
  h: Html.H<M>,
  { title, text, action }: { title: string; text: string; action: View.Content<M> },
) =>
  h.section
    .class('flex flex-col items-start gap-4')
    .children(
      h.h1.class('text-title').children(title),
      h.p.class('text-muted-foreground').children(text),
      h.div.class('mt-2').children(action),
    )
