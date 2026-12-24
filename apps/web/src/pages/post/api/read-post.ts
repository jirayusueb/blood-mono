import { Effect, Schema } from 'effect'
import { Query } from 'effect/ui'
import { ApiError, Blog, PostsTag, PublishedPost } from '@/shared/api'
import { finishPostHtml } from '../lib/finish-post-html'
import { readingMinutes } from '../lib/reading-time'

export class ReadPost extends Query.Service<ReadPost>()('post/ReadPost', {
  args: { slug: Schema.String },
  success: Schema.Struct({ ...PublishedPost.fields, minutes: Schema.Number }),
  error: ApiError,
  staleTime: '30 seconds',
  tags: [PostsTag],
}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const blog = yield* Blog
      return ({ slug }) =>
        blog.read(slug).pipe(
          Effect.flatMap((post) =>
            Effect.tryPromise(() => finishPostHtml(post.html)).pipe(
              // The backend's own HTML can be read as it is.
              Effect.catch((cause) => Effect.as(Effect.logWarning('The post could not be finished', cause), post.html)),
              Effect.map((html) => ({ ...post, html, minutes: readingMinutes(post.html) })),
            ),
          ),
        )
    }),
  )
}
