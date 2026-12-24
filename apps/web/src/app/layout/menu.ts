import { AppRoute } from '@/shared/config'

type Page = (typeof AppRoute.Type)['_tag']

export interface MenuEntry {
  readonly page: Page
  readonly label: string
  readonly href: string
  /** The pages below it, where it is still the entry the reader is in. */
  readonly holds: ReadonlyArray<Page>
}

export const menu = {
  posts: { page: 'Home', label: 'Posts', href: AppRoute.Home.href(), holds: ['Post'] },
  myPosts: { page: 'MyPosts', label: 'My posts', href: AppRoute.MyPosts.href(), holds: ['NewPost', 'EditPost'] },
} satisfies Record<string, MenuEntry>

/** The value of `aria-current` for `entry` while `page` is on screen. */
export const currentIn = (entry: MenuEntry, page: Page) =>
  entry.page === page ? 'page' : entry.holds.includes(page) ? 'true' : undefined
