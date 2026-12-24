import { Layer, Schema } from 'effect'
import { AsyncResult } from 'effect/reactivity'
import { Command, Component, Head, Router, UiSchema } from 'effect/ui'
import { Html } from 'effect/ui/html'
import { Blog, explain } from '@/shared/api'
import { AppRoute } from '@/shared/config'
import { formatDate } from '@/shared/lib/format-date'
import { ErrorAlert } from '@/shared/ui/error-alert'
import { Input } from '@/shared/ui/input'
import { LoadMore } from '@/shared/ui/load-more'
import { Loading } from '@/shared/ui/loading'
import { TagLinks } from '@/shared/ui/tag-links'
import { SearchPosts } from '../api/search-posts'
import { matchedParts } from '../model/matched-parts'

const Message = UiSchema.TaggedEnum({
  ChangedQuery: { value: Schema.String },
  ReachedEnd: {},
})

const Highlighted = <M>(h: Html.H<M>, text: string, query: string) =>
  matchedParts(text, query).map((part, index) =>
    index % 2 === 1
      ? h.mark.key(`${index}`).class('bg-primary/15 text-foreground rounded-xs').children(part)
      : part,
  )

/** What is searched for lives in the URL only, so a link shows the same results. */
export const SearchPage = Html.component({
  name: 'SearchPage',
  props: Schema.Struct({ route: AppRoute.subset(['Search']) }),
  model: Schema.Null,
  message: Message,
  queries: {
    posts: {
      query: SearchPosts,
      debounce: '300 millis',
      args: ({ props }) => {
        const query = props.route.search.q?.trim() ?? ''
        return query === '' ? undefined : { query }
      },
    },
  },
})
  .make({
    init: () => null,
    update: {
      ChangedQuery: ($, { value }) =>
        $.run(
          Router.patchSearch(AppRoute, $.props.route, { q: value || undefined }).pipe(Command.asNoop),
        ),
      ReachedEnd: ($) => $.loadMore('posts'),
    },
    head: ({ props }) => [
      Head.title(props.route.search.q === undefined ? 'Search' : `Search: ${props.route.search.q}`),
    ],
    view: (h) => {
      const q = h.props.route.search.q ?? ''
      const query = q.trim()

      return h.section.class('flex flex-col gap-8').children(
        h.div.class('flex flex-col gap-4').children(
          h.h1.class('text-2xl font-semibold').children('Search'),
          Input(h, {
            props: { value: q },
            onUpdate: ({ value }) => Message.ChangedQuery({ value }),
          }).attrs({
            type: 'search',
            maxlength: '100',
            placeholder: 'Words in a title, a tag or the text',
            'aria-label': 'Search posts',
          }),
        ),
        query !== '' &&
          AsyncResult.builder(h.queries.posts)
            .onInitial(() => Loading(h))
            .onErrorTag('ApiError', (error) =>
              ErrorAlert(h, explain(error, { 'bad-search': 'Type at least one letter or digit.' })),
            )
            .onSuccess(({ items, pages, more }, { waiting }) =>
              h.div
                .class('flex flex-col gap-8 transition-opacity aria-busy:opacity-60')
                .attr('aria-busy', `${waiting}`)
                .children(
                  items.length === 0
                    ? h.p
                        .class('text-muted-foreground')
                        .attr('role', 'status')
                        .children(`No posts match “${query}”.`)
                    : h.ul.class('flex flex-col gap-8').children(
                        items.map((post) =>
                          h.li.key(post.slug).class('flex flex-col gap-2').children(
                            h.h2.class('text-lg font-medium break-words').children(
                              h.a
                                .class('underline-offset-4 hover:underline')
                                .attr('href', AppRoute.Post.href({ params: { slug: post.slug } }))
                                .children(Highlighted(h, post.title, query)),
                            ),
                            h.p
                              .class('text-muted-foreground text-sm')
                              .children(`${post.author_name} · ${formatDate(post.published_at)}`),
                            post.excerpt !== '' &&
                              h.p
                                .class('text-sm break-words')
                                .children(Highlighted(h, post.excerpt, query)),
                            TagLinks(h, post.tags),
                          ),
                        ),
                      ),
                  LoadMore(h, { more, loadedPages: pages.length, onReach: Message.ReachedEnd() }),
                ),
            )
            .orNull(),
      )
    },
  })
  .pipe(Component.provide(SearchPosts.layer.pipe(Layer.provide(Blog.layerHttp))))
