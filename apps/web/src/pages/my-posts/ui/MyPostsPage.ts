import { Layer, Schema } from 'effect'
import { AsyncResult } from 'effect/reactivity'
import { Component, Head, Router, UiSchema } from 'effect/ui'
import { Html } from 'effect/ui/html'
import { Blog, explain } from '@/shared/api'
import { AppRoute } from '@/shared/config'
import { formatDate } from '@/shared/lib/format-date'
import { lastKnown } from '@/shared/lib/last-known'
import { textLang } from '@/shared/lib/text-lang'
import { Appear } from '@/shared/ui/appear'
import { ButtonLink } from '@/shared/ui/button-link'
import { EmptyState } from '@/shared/ui/empty-state'
import { LoadFailure } from '@/shared/ui/LoadFailure'
import { LoadMore } from '@/shared/ui/load-more'
import { Placeholder } from '@/shared/ui/placeholder'
import { PostStatus } from '@/shared/ui/post-status'
import { SessionEnded } from '@/shared/ui/session-ended'
import { Skeleton } from '@/shared/ui/skeleton'
import { ListOwnPosts } from '../api/list-own-posts'

const Message = UiSchema.TaggedEnum({
  ReachedEnd: {},
})

const Heading = <M>(h: Html.H<M>) =>
  h.div
    .class('flex flex-wrap items-center justify-between gap-4')
    .children(
      h.h1.class('text-title').children('My posts'),
      ButtonLink(h, { href: AppRoute.NewPost.href() }).children('New post'),
    )

/** Shaped like the rows below, so nothing moves when they arrive. */
const RowsPlaceholder = <M>(h: Html.H<M>, count: number) =>
  Placeholder(
    h,
    h.div.class('divide-y').children(
      Array.from({ length: count }, (_, index) =>
        h.div
          .key(String(index))
          .class('flex flex-wrap items-center gap-x-3 gap-y-1 py-4')
          .children(
            h.div
              .class('text-body h-[1.7em] min-w-0 flex-1 basis-full sm:basis-60 py-1')
              .children(Skeleton(h, { class: 'h-full w-3/5' })),
            Skeleton(h, { class: 'h-5 w-16 rounded-4xl' }),
            Skeleton(h, { class: 'my-1 h-4 w-44' }),
          ),
      ),
    ),
  )

/** While it is not yet known who is signed in. */
export const MyPostsPlaceholder = <M>(h: Html.H<M>) =>
  h.section.class('flex flex-col gap-8').children(Heading(h), RowsPlaceholder(h, 5))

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
    // A list still on its way is too short to scroll back to where the reader was.
    subscriptions: ({ queries }) => [AsyncResult.isInitial(queries.posts) && Router.unsettled],
    view: (h) =>
      h.section.class('flex flex-col gap-8').children(
        Heading(h),
        AsyncResult.builder(lastKnown(h.queries.posts))
          .onInitial(() => RowsPlaceholder(h, 5))
          .onErrorTag('ApiError', (error, { waiting }) =>
            error.problem === 'signed-out'
              ? SessionEnded(h)
              : LoadFailure(h, { props: { reason: explain(error), isTrying: waiting } }),
          )
          .onSuccess(({ items, pages, more }) =>
            h.div.class('flex flex-col gap-6').children(
              items.length === 0
                ? EmptyState(h, {
                    title: 'You have not written anything yet',
                    text: 'Start a draft. Nobody sees it until you publish it.',
                  })
                : h.ul.class('divide-y').children(
                    items.map((post, index) =>
                      h.li
                        .key(String(post.id))
                        .onMount(Appear({ step: index }))
                        .class('flex flex-wrap items-center gap-x-3 gap-y-1 py-4')
                        .children(
                          h.a
                            .attr('lang', textLang(post.title))
                            .class(
                              'min-w-0 flex-1 basis-full sm:basis-60 tap-area hover:text-link text-pretty font-semibold underline-offset-4 hover:underline',
                            )
                            .attr('href', AppRoute.EditPost.href({ params: { id: post.id } }))
                            .children(post.title),
                          PostStatus(h, post.status),
                          h.span
                            .class('text-muted-foreground text-meta')
                            .children(`Edited ${formatDate(post.updated_at)}`),
                        ),
                    ),
                  ),
              LoadMore(h, {
                more,
                loadedPages: pages.length,
                onReach: Message.ReachedEnd(),
                placeholder: RowsPlaceholder(h, 2),
              }),
            ),
          )
          .orNull(),
      ),
  })
  .pipe(Component.provide(ListOwnPosts.layer.pipe(Layer.provide(Blog.layerHttp))))
