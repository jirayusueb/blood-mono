import type { Html } from 'effect/ui/html'
import type { AppRoute } from '@/shared/config'
import { Icon, type IconData } from '@/shared/lib/icon'
import { FileTextIcon, SearchIcon, SquarePenIcon } from '@/shared/lib/icons'
import { currentIn, menu, type MenuEntry } from './menu'

const tabClass =
  'text-muted-foreground active:text-link aria-[current]:text-link aria-expanded:text-link relative flex h-14 flex-col items-center justify-center gap-0.5 text-xs font-medium focus-visible:-outline-offset-4 before:absolute before:inset-x-1/4 before:top-0 aria-[current]:before:border-t-2 aria-expanded:before:border-t-2'

/** The menu on a phone, under the thumb. */
export const TabBar = <M>(
  h: Html.H<M>,
  {
    route,
    isAuthor,
    searching,
    onSearch,
  }: {
    route: typeof AppRoute.Type
    isAuthor: boolean
    searching: boolean
    onSearch: M
  },
) => {
  const tab = (entry: MenuEntry, icon: IconData) =>
    h.a
      .key(entry.page)
      .class(tabClass)
      .attrs({ href: entry.href, 'aria-current': currentIn(entry, route._tag) })
      .children(Icon(h, icon, { class: 'size-5' }), entry.label)

  return h.nav
    .class('tab-bar bg-background fixed inset-x-0 bottom-0 grid auto-cols-fr grid-flow-col border-t sm:hidden')
    .attr('aria-label', 'Tabs')
    .children(
      tab(menu.posts, FileTextIcon),
      h.button
        .class(tabClass)
        .attrs({ type: 'button', 'aria-haspopup': 'dialog', 'aria-expanded': `${searching}` })
        .on('click', onSearch)
        .children(Icon(h, SearchIcon, { class: 'size-5' }), 'Search'),
      isAuthor && tab(menu.myPosts, SquarePenIcon),
    )
}
