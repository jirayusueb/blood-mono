import { Effect, Schema } from 'effect'
import { Query } from 'effect/ui'
import { ApiError, Blog, OwnPost, PostsTag } from '@/shared/api'

export class GetOwnPost extends Query.Service<GetOwnPost>()('post-editor/GetOwnPost', {
  args: { id: Schema.Number },
  success: OwnPost,
  error: ApiError,
  staleTime: '30 seconds',
  // Writing that goes on from an old copy would be saved over the newer one.
  idleTimeToLive: 0,
  tags: [PostsTag],
}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const blog = yield* Blog
      return ({ id }) => blog.getOwn(id)
    }),
  )
}
