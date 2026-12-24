import type { Html } from 'effect/ui/html'
import { AppRoute } from '@/shared/config'
import { formatDate } from '@/shared/lib/format-date'
import { textLang } from '@/shared/lib/text-lang'

/** The line under a post's title: its date, how long it takes to read when that is known, and links to its tags. */
export const PostMeta = <M>(
  h: Html.H<M>,
  { published_at, tags, minutes }: { published_at: string; tags: ReadonlyArray<string>; minutes?: number },
) =>
  h.div.class('text-muted-foreground text-meta flex flex-wrap gap-x-4').children(
    h.time.attr('datetime', published_at).children(formatDate(published_at)),
    minutes !== undefined && h.span.children(`${minutes} min read`),
    tags.length > 0 &&
      h.ul
        .class('flex min-w-0 flex-wrap gap-x-4')
        .attr('aria-label', 'Tags')
        .children(
          tags.map((tag) =>
            h.li
              .key(tag)
              .class('min-w-0')
              .children(
                h.a
                  .class('inline-link tap-area')
                  .attr('lang', textLang(tag))
                  .attr('href', AppRoute.Home.href({ search: { tag } }))
                  .children(tag),
              ),
          ),
        ),
  )
