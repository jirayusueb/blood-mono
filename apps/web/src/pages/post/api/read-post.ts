import { Effect, Schema } from 'effect'
import { Query } from 'effect/ui'
import { ApiError, Blog, PostsTag, PublishedPost } from '@/shared/api'

export class ReadPost extends Query.Service<ReadPost>()('post/ReadPost', {
  args: { slug: Schema.String },
  success: PublishedPost,
  error: ApiError,
  staleTime: '30 seconds',
  tags: [PostsTag],
}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const blog = yield* Blog
      return ({ slug }) => blog.read(slug)
    }),
  )
}
