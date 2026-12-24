import { Effect, Option, Schema } from 'effect'
import { Query } from 'effect/ui'
import { ApiError, Blog, FoundPostPage, PostsTag } from '@/shared/api'

export class SearchPosts extends Query.InfiniteService<SearchPosts>()('search-posts/SearchPosts', {
  args: { query: Schema.String },
  page: FoundPostPage,
  items: (page) => page.posts,
  key: (post) => post.slug,
  cursor: Schema.String,
  next: (lastPage) => Option.fromNullishOr(lastPage.next_cursor),
  error: ApiError,
  staleTime: '30 seconds',
  tags: [PostsTag],
}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const blog = yield* Blog
      return ({ query }, cursor) => blog.search({ query, cursor: Option.getOrUndefined(cursor) })
    }),
  )
}
