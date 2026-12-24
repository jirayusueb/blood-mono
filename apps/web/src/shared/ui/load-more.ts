import { Stream } from 'effect'
import { Mount, type Query, type View } from 'effect/ui'
import { type Html, HtmlMount } from 'effect/ui/html'
import { type ApiError, explain } from '@/shared/api'
import { handOnFocus, isFocusLost } from '@/shared/lib/hand-on-focus'
import { Button } from './button'
import { ErrorAlert } from './error-alert'

/** `onScreen` also reports `false`, which must not load anything. */
const ReachEnd = Mount.makeStream('ReachEnd', { args: {} }, (node: HTMLElement) =>
  HtmlMount.onScreen(node, { rootMargin: '400px' }).pipe(Stream.filter((visible) => visible)),
)

/** When trying again works, the first new item takes over the focus of the button. */
const HandFocusToNextItem = handOnFocus('HandFocusToNextItem', (failure) => {
  const list = failure.parentElement?.querySelector('ul')
  const length = list?.children.length ?? 0
  return () => {
    const around = list?.parentElement
    if (!list || !around) return
    const handOn = () => {
      const next = list.children[length]?.querySelector('a') ?? list.nextElementSibling?.querySelector('button')
      if (next && isFocusLost()) next.focus({ preventScroll: true })
      if (next || !list.isConnected || !isFocusLost()) loading.disconnect()
    }
    const loading = new MutationObserver(handOn)
    loading.observe(around, { childList: true, subtree: true })
  }
})

/**
 * The end of a list that loads as the reader scrolls to it. `onReach` asks for the next page. After a
 * failure it waits for a click, or a server that is down would be asked again and again.
 */
export const LoadMore = <M>(
  h: Html.H<M>,
  {
    more,
    loadedPages,
    onReach,
    placeholder,
  }: { more: Query.More<ApiError>; loadedPages: number; onReach: M; placeholder: View.Content<M> },
) => {
  switch (more._tag) {
    case 'End':
      return null
    case 'Loading':
      return h.div.key('loading').children(placeholder)
    case 'Failed':
      return h.div
        .key('failed')
        .class('flex flex-col items-start gap-3')
        .children(
          ErrorAlert(h, explain(more.error)),
          Button(h, { variant: 'outline', onPress: onReach }).children('Try again'),
        )
        .onMount(HandFocusToNextItem())
    case 'Available':
      // `ReachEnd` reports once per element. A new key per page makes it report again when a short
      // page leaves this still on screen.
      return h.div
        .key(`page-${loadedPages}`)
        .class('h-px')
        .onMount(ReachEnd().pipe(Mount.map(() => onReach)))
  }
}
