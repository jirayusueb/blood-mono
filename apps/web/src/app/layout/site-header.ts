import type { Html } from 'effect/ui/html'
import type { User } from '@/shared/auth'
import { AppRoute } from '@/shared/config'
import { Icon } from '@/shared/lib/icon'
import { SearchIcon } from '@/shared/lib/icons'
import { currentIn, menu, type MenuEntry } from './menu'

const itemClass =
  'text-muted-foreground hover:text-link aria-[current]:text-foreground py-2 underline-offset-4 hover:underline'

/**
 * `user` is the author, when signed in. Nobody else needs to sign in, so nothing here leads there. The author's
 * links stand apart from the others, so nothing moves when they come. Phones have the tab bar instead of most of this.
 */
export const SiteHeader = <M>(
  h: Html.H<M>,
  {
    route,
    user,
    signingOut,
    onSearch,
    onSignOut,
  }: {
    route: typeof AppRoute.Type
    user: User | null | undefined
    signingOut: boolean
    onSearch: M
    onSignOut: M
  },
) => {
  const link = (entry: MenuEntry) =>
    h.a
      .key(entry.page)
      .class(itemClass)
      .attrs({ href: entry.href, 'aria-current': currentIn(entry, route._tag) })
      .children(entry.label)

  return h.header
    .class('site-header flex min-h-11 flex-wrap items-center justify-between gap-x-6 whitespace-nowrap')
    .children(
      h.div.class('flex items-center gap-8').children(
        h.a
          .class('hover:text-link flex items-center gap-2.5 py-2 font-bold')
          .attr('href', AppRoute.Home.href())
          .children(h.img.attrs({ src: '/logo.svg', alt: '', width: '28', height: '28' }), 'Blog'),
        h.nav
          .class('hidden gap-6 sm:flex')
          .attr('aria-label', 'Site')
          .children(
            link(menu.posts),
            h.button
              .class(`${itemClass} inline-flex cursor-pointer items-center gap-2`)
              .attrs({ type: 'button', 'aria-haspopup': 'dialog', 'aria-keyshortcuts': 'Meta+K Control+K' })
              .on('click', onSearch)
              .children(Icon(h, SearchIcon, { class: 'size-4' }), 'Search'),
          ),
      ),
      user &&
        h.nav
          .class('flex items-center gap-6')
          .attr('aria-label', 'Account')
          .children(
            h.div.class('hidden sm:flex').children(link(menu.myPosts)),
            h.button
              .class(`${itemClass} cursor-pointer disabled:opacity-60`)
              .attrs({ type: 'button', title: `Signed in as ${user.name}` })
              .disabled(signingOut)
              .on('click', onSignOut)
              .children('Sign out'),
          ),
    )
}
