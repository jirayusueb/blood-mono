import { Effect, Option, Schema } from 'effect'
import { Query } from 'effect/ui'
import { ApiError, Blog, OwnPostPage, PostsTag } from '@/shared/api'

export class ListOwnPosts extends Query.InfiniteService<ListOwnPosts>()('my-posts/ListOwnPosts', {
  // The session decides whose posts come back. The author is here so that one account's cached posts
  // never show to the next person who signs in.
  args: { authorId: Schema.Number },
  page: OwnPostPage,
  items: (page) => page.posts,
  key: (post) => String(post.id),
  cursor: Schema.String,
  next: (lastPage) => Option.fromNullishOr(lastPage.next_cursor),
  error: ApiError,
  staleTime: '30 seconds',
  tags: [PostsTag],
}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const blog = yield* Blog
      return (_, cursor) => blog.listOwn(Option.getOrUndefined(cursor))
    }),
  )
}
