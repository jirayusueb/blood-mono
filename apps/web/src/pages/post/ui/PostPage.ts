import { Layer, Schema } from 'effect'
import { AsyncResult } from 'effect/reactivity'
import { Component, Head, Mount, Router, UiSchema } from 'effect/ui'
import { Html } from 'effect/ui/html'
import { Blog, explain } from '@/shared/api'
import { AppRoute } from '@/shared/config'
import { lastKnown } from '@/shared/lib/last-known'
import { textLang } from '@/shared/lib/text-lang'
import { Appear } from '@/shared/ui/appear'
import { EmptyPage } from '@/shared/ui/empty-state'
import { LoadFailure } from '@/shared/ui/LoadFailure'
import { Placeholder, TextLines } from '@/shared/ui/placeholder'
import { PostMeta } from '@/shared/ui/post-meta'
import { Skeleton } from '@/shared/ui/skeleton'
import { ReadPost } from '../api/read-post'
import { ShowHtml } from './show-html'

const Message = UiSchema.TaggedEnum({
  ShowedPost: {},
})

const PostPlaceholder = <M>(h: Html.H<M>) =>
  Placeholder(
    h,
    h.div
      .class('flex flex-col gap-10')
      .children(
        h.div
          .class('flex flex-col gap-3')
          .children(Skeleton(h, { class: 'text-title h-[1.25em] w-4/5' }), Skeleton(h, { class: 'my-1 h-4 w-44' })),
        TextLines(h),
      ),
  )

export const PostPage = Html.component({
  name: 'PostPage',
  props: Schema.Struct({ slug: Schema.String }),
  model: Schema.Struct({ isShown: Schema.Boolean }),
  message: Message,
  // The model tells what is on the page now, not what was there the last time.
  restore: false,
  queries: { post: { query: ReadPost, args: ({ props }) => ({ slug: props.slug }) } },
})
  .make({
    init: () => ({ isShown: false }),
    update: { ShowedPost: ($) => $.set({ isShown: true }) },
    head: ({ queries }) => [
      Head.title(
        AsyncResult.builder(lastKnown(queries.post))
          .onSuccess(({ title }) => title)
          .onErrorTag('ApiError', ({ problem }) =>
            problem === 'post-missing' ? 'Post not found' : 'Could not be loaded',
          )
          .orElse(() => 'Post'),
      ),
    ],
    // The new page is announced by its title, and has no place to scroll back to until its text is in.
    subscriptions: ({ model, queries }) => [!AsyncResult.isFailure(queries.post) && !model.isShown && Router.unsettled],
    view: (h) =>
      h.div(
        AsyncResult.builder(lastKnown(h.queries.post))
          .onInitial(() => PostPlaceholder(h))
          .onErrorTag('ApiError', (error, { waiting }) =>
            error.problem === 'post-missing'
              ? EmptyPage(h, {
                  title: 'There is no post here',
                  text: 'The address may be mistyped, or the post was taken down.',
                  action: h.a
                    .class('inline-link tap-area')
                    .attr('href', AppRoute.Home.href())
                    .children('See all posts'),
                })
              : LoadFailure(h, { props: { reason: explain(error), isTrying: waiting, isWholePage: true } }),
          )
          .onSuccess((post) =>
            h.article
              .class('flex flex-col gap-10')
              .onMount(Appear({ step: 0 }))
              .children(
                h.header
                  .class('flex flex-col gap-3')
                  .children(
                    h.h1.class('text-title').attr('lang', textLang(post.title)).children(post.title),
                    PostMeta(h, post),
                  ),
                h.div
                  .class('post-body')
                  .onMount(ShowHtml({ html: post.html }).pipe(Mount.map(() => Message.ShowedPost()))),
              ),
          )
          .orNull(),
      ),
  })
  .pipe(Component.provide(ReadPost.layer.pipe(Layer.provide(Blog.layerHttp))))
