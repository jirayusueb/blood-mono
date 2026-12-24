import type { Html } from 'effect/ui/html'
import { AppRoute } from '@/shared/config'
import { badgeVariants } from './badge'

export const TagLinks = <M>(h: Html.H<M>, tags: ReadonlyArray<string>) =>
  tags.length === 0
    ? null
    : h.ul.class('flex flex-wrap gap-1.5').attr('aria-label', 'Tags').children(
        tags.map((tag) =>
          h.li.key(tag).children(
            h.a
              .class(badgeVariants({ variant: 'secondary' }))
              .attr('href', AppRoute.Home.href({ search: { tag } }))
              .children(tag),
          ),
        ),
      )
