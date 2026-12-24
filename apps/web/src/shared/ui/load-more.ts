import { Stream } from 'effect'
import { Mount, type Query } from 'effect/ui'
import { type Html, HtmlMount } from 'effect/ui/html'
import { type ApiError, explain } from '@/shared/api'
import { Button } from './button'
import { ErrorAlert } from './error-alert'
import { Loading } from './loading'

/** `onScreen` also reports `false`, which must not load anything. */
const ReachEnd = Mount.makeStream('ReachEnd', { args: {} }, (node: HTMLElement) =>
  HtmlMount.onScreen(node, { rootMargin: '400px' }).pipe(Stream.filter((visible) => visible)),
)

/**
 * The end of a list that loads as the reader scrolls to it. `onReach` asks for the next page. After a
 * failure it waits for a click, or a server that is down would be asked again and again.
 */
export const LoadMore = <M>(
  h: Html.H<M>,
  { more, loadedPages, onReach }: { more: Query.More<ApiError>; loadedPages: number; onReach: M },
) => {
  switch (more._tag) {
    case 'End':
      return null
    case 'Loading':
      return h.div.key('loading').attr('role', 'status').children(Loading(h))
    case 'Failed':
      return h.div.key('failed').class('flex flex-col items-start gap-3').children(
        ErrorAlert(h, explain(more.error)),
        Button(h, { variant: 'outline', onPress: onReach }).children('Try again'),
      )
    case 'Available':
      // `ReachEnd` reports once per element. A new key per page makes it report again when a short
      // page leaves this still on screen.
      return h.div
        .key(`page-${loadedPages}`)
        .class('h-px')
        .onMount(ReachEnd().pipe(Mount.map(() => onReach)))
  }
}
