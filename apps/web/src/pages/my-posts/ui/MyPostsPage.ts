import { Layer, Schema } from 'effect'
import { AsyncResult } from 'effect/reactivity'
import { Component, Head, UiSchema } from 'effect/ui'
import { Html } from 'effect/ui/html'
import { Blog, explain } from '@/shared/api'
import { AppRoute } from '@/shared/config'
import { formatDate } from '@/shared/lib/format-date'
import { Badge } from '@/shared/ui/badge'
import { buttonVariants } from '@/shared/ui/button'
import { ErrorAlert } from '@/shared/ui/error-alert'
import { LoadMore } from '@/shared/ui/load-more'
import { Loading } from '@/shared/ui/loading'
import { ListOwnPosts } from '../api/list-own-posts'

const Message = UiSchema.TaggedEnum({
  ReachedEnd: {},
})

export const MyPostsPage = Html.component({
  name: 'MyPostsPage',
  props: Schema.Struct({ authorId: Schema.Number }),
  model: Schema.Null,
  message: Message,
  queries: {
    posts: { query: ListOwnPosts, args: ({ props }) => ({ authorId: props.authorId }) },
  },
})
  .make({
    init: () => null,
    update: { ReachedEnd: ($) => $.loadMore('posts') },
    head: () => [Head.title('My posts')],
    view: (h) =>
      h.section.class('flex flex-col gap-6').children(
        h.div.class('flex items-center justify-between gap-4').children(
          h.h1.class('text-2xl font-semibold').children('My posts'),
          h.a.class(buttonVariants()).attr('href', AppRoute.NewPost.href()).children('New post'),
        ),
        AsyncResult.builder(h.queries.posts)
          .onInitial(() => Loading(h))
          .onErrorTag('ApiError', (error) => ErrorAlert(h, explain(error)))
          .onSuccess(({ items, pages, more }) =>
            h.div.class('flex flex-col gap-6').children(
              items.length === 0
                ? h.p.class('text-muted-foreground').children('You have not written anything yet.')
                : h.ul.class('divide-y').children(
                    items.map((post) =>
                      h.li
                        .key(String(post.id))
                        .class('flex flex-wrap items-center gap-x-3 gap-y-1 py-3')
                        .children(
                          h.a
                            .class('min-w-0 flex-1 basis-60 font-medium break-words underline-offset-4 hover:underline')
                            .attr('href', AppRoute.EditPost.href({ params: { id: post.id } }))
                            .children(post.title),
                          Badge(h, {
                            variant: post.status === 'published' ? 'default' : 'secondary',
                          }).children(post.status),
                          h.span
                            .class('text-muted-foreground text-sm')
                            .children(`Edited ${formatDate(post.updated_at)}`),
                        ),
                    ),
                  ),
              LoadMore(h, { more, loadedPages: pages.length, onReach: Message.ReachedEnd() }),
            ),
          )
          .orNull(),
      ),
  })
  .pipe(Component.provide(ListOwnPosts.layer.pipe(Layer.provide(Blog.layerHttp))))
