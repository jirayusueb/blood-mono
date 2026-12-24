import { Layer, Schema } from 'effect'
import { AsyncResult } from 'effect/reactivity'
import { Component, Head, UiSchema } from 'effect/ui'
import { Html } from 'effect/ui/html'
import { Blog, explain } from '@/shared/api'
import { AppRoute } from '@/shared/config'
import { formatDate } from '@/shared/lib/format-date'
import { ErrorAlert } from '@/shared/ui/error-alert'
import { LoadMore } from '@/shared/ui/load-more'
import { Loading } from '@/shared/ui/loading'
import { TagLinks } from '@/shared/ui/tag-links'
import { ListPublishedPosts } from '../api/list-published-posts'

const Message = UiSchema.TaggedEnum({
  ReachedEnd: {},
})

/** The tag lives in the URL only, so a link shows the same list. */
export const HomePage = Html.component({
  name: 'HomePage',
  props: Schema.Struct({ route: AppRoute.subset(['Home']) }),
  model: Schema.Null,
  message: Message,
  queries: {
    posts: {
      query: ListPublishedPosts,
      args: ({ props }) => ({ tag: props.route.search.tag }),
    },
  },
})
  .make({
    init: () => null,
    update: { ReachedEnd: ($) => $.loadMore('posts') },
    head: ({ props }) => [
      Head.title(props.route.search.tag === undefined ? 'Posts' : `Posts tagged ${props.route.search.tag}`),
    ],
    view: (h) => {
      const { tag } = h.props.route.search

      return h.section.class('flex flex-col gap-8').children(
        h.div.class('flex flex-wrap items-baseline gap-x-4 gap-y-1').children(
          h.h1.class('text-2xl font-semibold').children(tag === undefined ? 'Posts' : `Posts tagged ${tag}`),
          tag !== undefined &&
            h.a
              .class('text-muted-foreground text-sm underline underline-offset-4')
              .attr('href', AppRoute.Home.href())
              .children('Show all'),
        ),
        AsyncResult.builder(h.queries.posts)
          .onInitial(() => Loading(h))
          .onErrorTag('ApiError', (error) =>
            ErrorAlert(h, explain(error, { 'bad-tags': 'That is not a tag a post can have.' })),
          )
          .onSuccess(({ items, pages, more }) =>
            h.div.class('flex flex-col gap-8').children(
              items.length === 0
                ? h.p.class('text-muted-foreground').children('No posts here yet.')
                : h.ul.class('flex flex-col gap-8').children(
                    items.map((post) =>
                      h.li.key(post.slug).class('flex flex-col gap-2').children(
                        h.h2.class('text-lg font-medium break-words').children(
                          h.a
                            .class('underline-offset-4 hover:underline')
                            .attr('href', AppRoute.Post.href({ params: { slug: post.slug } }))
                            .children(post.title),
                        ),
                        h.p
                          .class('text-muted-foreground text-sm')
                          .children(`${post.author_name} · ${formatDate(post.published_at)}`),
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
  .pipe(Component.provide(ListPublishedPosts.layer.pipe(Layer.provide(Blog.layerHttp))))
