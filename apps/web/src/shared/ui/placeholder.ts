import type { Html } from 'effect/ui/html'
import type { View } from 'effect/ui'
import { Skeleton } from './skeleton'

/**
 * Wraps the grey shapes shown while something loads. They wait a moment before they show, so a fast answer
 * doesn't flicker.
 */
export const Placeholder = <M>(h: Html.H<M>, shapes: View.Content<M>) =>
  h.div
    // Without its own key it would be turned into what was loaded, which browsers can count as a layout shift.
    .key('placeholder')
    .attr('role', 'status')
    .class('animate-in fade-in fill-mode-both delay-150 motion-reduce:**:data-[slot=skeleton]:animate-none')
    .children(h.span.class('sr-only').children('Loading…'), h.div.attr('aria-hidden', 'true').children(shapes))

const LINE_WIDTHS = ['w-full', 'w-11/12', 'w-full', 'w-4/5', 'w-2/3']

/** Shapes like the lines of a post. */
export const TextLines = <M>(h: Html.H<M>) =>
  h.div
    .class('flex flex-col')
    .children(LINE_WIDTHS.map((width, index) => Skeleton(h, { class: `my-2 h-4 ${width}` }).key(String(index))))
