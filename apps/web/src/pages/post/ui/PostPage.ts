import { Layer, Schema } from 'effect'
import { AsyncResult } from 'effect/reactivity'
import { Component, Head } from 'effect/ui'
import { Html } from 'effect/ui/html'
import { Blog, explain } from '@/shared/api'
import { formatDate } from '@/shared/lib/format-date'
import { ErrorAlert } from '@/shared/ui/error-alert'
import { Loading } from '@/shared/ui/loading'
import { TagLinks } from '@/shared/ui/tag-links'
import { ReadPost } from '../api/read-post'
import { ShowHtml } from './show-html'

export const PostPage = Html.component({
  name: 'PostPage',
  props: Schema.Struct({ slug: Schema.String }),
  model: Schema.Null,
  message: Schema.Never,
  queries: { post: { query: ReadPost, args: ({ props }) => ({ slug: props.slug }) } },
})
  .make({
    init: () => null,
    update: ($) => $.model,
    head: ({ queries }) => [
      Head.title(AsyncResult.isSuccess(queries.post) ? queries.post.value.title : 'Post'),
    ],
    view: (h) =>
      h.div(
        AsyncResult.builder(h.queries.post)
          .onInitial(() => Loading(h))
          .onErrorTag('ApiError', (error) =>
            ErrorAlert(h, explain(error, { 'post-missing': 'There is no post at this address.' })),
          )
          .onSuccess((post) =>
            h.article.class('flex flex-col gap-6').children(
              h.header.class('flex flex-col gap-3').children(
                h.h1.class('text-3xl font-semibold break-words').children(post.title),
                h.p
                  .class('text-muted-foreground text-sm')
                  .children(`${post.author_name} · ${formatDate(post.published_at)}`),
                TagLinks(h, post.tags),
              ),
              h.div.class('post-body').onMount(ShowHtml({ html: post.html })),
            ),
          )
          .orNull(),
      ),
  })
  .pipe(Component.provide(ReadPost.layer.pipe(Layer.provide(Blog.layerHttp))))
