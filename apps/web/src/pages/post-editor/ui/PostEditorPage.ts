import { Layer, Schema } from 'effect'
import { AsyncResult } from 'effect/reactivity'
import { Component, Head } from 'effect/ui'
import { Html } from 'effect/ui/html'
import { Blog, explain } from '@/shared/api'
import { ErrorAlert } from '@/shared/ui/error-alert'
import { Loading } from '@/shared/ui/loading'
import { GetOwnPost } from '../api/get-own-post'
import { PostForm } from './PostForm'

export const PostEditorPage = Html.component({
  name: 'PostEditorPage',
  props: Schema.Struct({ id: Schema.NullOr(Schema.Number) }),
  model: Schema.Null,
  message: Schema.Never,
  queries: {
    post: {
      query: GetOwnPost,
      args: ({ props }) => (props.id === null ? undefined : { id: props.id }),
    },
  },
})
  .make({
    init: () => null,
    update: ($) => $.model,
    head: ({ props }) => [Head.title(props.id === null ? 'New post' : 'Edit post')],
    view: (h) =>
      h.section.class('flex flex-col gap-6').children(
        h.h1
          .class('text-2xl font-semibold')
          .children(h.props.id === null ? 'New post' : 'Edit post'),
        h.props.id === null
          ? PostForm(h, { key: 'new', props: { post: null } })
          : AsyncResult.builder(h.queries.post)
              .onInitial(() => Loading(h))
              .onErrorTag('ApiError', (error) =>
                ErrorAlert(h, explain(error, { 'post-missing': 'You have no such post.' })),
              )
              .onSuccess((post) => PostForm(h, { key: String(post.id), props: { post } }))
              .orNull(),
      ),
  })
  .pipe(Component.provide(GetOwnPost.layer.pipe(Layer.provide(Blog.layerHttp))))
