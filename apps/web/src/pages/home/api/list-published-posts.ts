import { Effect, Option, Schema } from 'effect'
import { Query } from 'effect/ui'
import { ApiError, Blog, PostsTag, PublishedPostPage } from '@/shared/api'

export class ListPublishedPosts extends Query.InfiniteService<ListPublishedPosts>()(
  'home/ListPublishedPosts',
  {
    args: { tag: Schema.UndefinedOr(Schema.String) },
    page: PublishedPostPage,
    items: (page) => page.posts,
    key: (post) => post.slug,
    cursor: Schema.String,
    next: (lastPage) => Option.fromNullishOr(lastPage.next_cursor),
    error: ApiError,
    staleTime: '30 seconds',
    tags: [PostsTag],
  },
) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const blog = yield* Blog
      return ({ tag }, cursor) =>
        blog.listPublished({ tag, cursor: Option.getOrUndefined(cursor) })
    }),
  )
}
