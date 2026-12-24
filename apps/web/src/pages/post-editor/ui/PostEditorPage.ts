import { Layer, Option, Schema } from 'effect'
import { AsyncResult } from 'effect/reactivity'
import { Component, Head } from 'effect/ui'
import { Html } from 'effect/ui/html'
import { Blog, explain } from '@/shared/api'
import { AppRoute } from '@/shared/config'
import { lastKnown } from '@/shared/lib/last-known'
import { EmptyState } from '@/shared/ui/empty-state'
import { LoadFailure } from '@/shared/ui/LoadFailure'
import { Placeholder } from '@/shared/ui/placeholder'
import { SessionEnded } from '@/shared/ui/session-ended'
import { Skeleton } from '@/shared/ui/skeleton'
import { GetOwnPost } from '../api/get-own-post'
import { PostForm } from './PostForm'

const FormPlaceholder = <M>(h: Html.H<M>) =>
  Placeholder(
    h,
    h.div.class('flex flex-col gap-6').children(
      Skeleton(h, { class: 'h-5 w-16 rounded-4xl' }),
      ['title', 'address', 'tags', 'content'].map((field) =>
        h.div
          .key(field)
          .class('flex flex-col gap-2')
          .children(
            Skeleton(h, { class: 'h-3.5 w-16' }),
            Skeleton(h, { class: field === 'content' ? 'h-80 w-full' : 'h-(--control-height) w-full' }),
            Skeleton(h, { class: 'my-1 h-4 w-56' }),
          ),
      ),
    ),
  )

/** While it is not yet known who is signed in. */
export const PostEditorPlaceholder = <M>(h: Html.H<M>, title: string) =>
  h.section.class('flex flex-col gap-8').children(h.h1.class('text-title').children(title), FormPlaceholder(h))

export const PostEditorPage = Html.component({
  name: 'PostEditorPage',
  props: Schema.Struct({ id: Schema.NullOr(Schema.Number) }),
  /** Its form stays when the first save gives the post an id. */
  model: Schema.Struct({ startedNew: Schema.Boolean }),
  message: Schema.Never,
  queries: {
    post: {
      query: GetOwnPost,
      args: ({ props }) => (props.id === null ? undefined : { id: props.id }),
    },
  },
})
  .make({
    init: ({ props }) => ({ startedNew: props.id === null }),
    update: ($) => $.model,
    head: ({ props }) => [Head.title(props.id === null ? 'New post' : 'Edit post')],
    view: (h, { startedNew }) =>
      h.section.class('flex flex-col gap-8').children(
        h.h1.class('text-title').children(h.props.id === null ? 'New post' : 'Edit post'),
        startedNew
          ? PostForm(h, { key: 'new', props: { post: Option.getOrNull(AsyncResult.value(h.queries.post)) } })
          : AsyncResult.builder(lastKnown(h.queries.post))
              .onInitial(() => FormPlaceholder(h))
              .onErrorTag('ApiError', (error, { waiting }) =>
                error.problem === 'post-missing'
                  ? EmptyState(h, {
                      title: 'You have no such post',
                      text: 'It may have been deleted, or it is someone else’s.',
                      action: h.a
                        .class('inline-link tap-area')
                        .attr('href', AppRoute.MyPosts.href())
                        .children('Back to my posts'),
                    })
                  : error.problem === 'signed-out'
                    ? SessionEnded(h)
                    : LoadFailure(h, { props: { reason: explain(error), isTrying: waiting } }),
              )
              .onSuccess((post) => PostForm(h, { key: String(post.id), props: { post } }))
              .orNull(),
      ),
  })
  .pipe(Component.provide(GetOwnPost.layer.pipe(Layer.provide(Blog.layerHttp))))
