import { Context, Effect, Layer, Schema } from 'effect'
import { HttpClientRequest, HttpClientResponse } from 'effect/http'
import { Query } from 'effect/ui'
import { type ApiError, orApiError } from './api-error'
import { apiClient } from './api-client'

export const PostSummary = Schema.Struct({
  title: Schema.String,
  slug: Schema.String,
  tags: Schema.Array(Schema.String),
  author_name: Schema.String,
  published_at: Schema.String,
})

/** `next_cursor` asks for the page after this one. It is null on the last page. */
export const PublishedPostPage = Schema.Struct({
  posts: Schema.Array(PostSummary),
  next_cursor: Schema.NullOr(Schema.String),
})

/** `excerpt` is plain text around the first match. */
export const FoundPost = Schema.Struct({ ...PostSummary.fields, excerpt: Schema.String })

export const FoundPostPage = Schema.Struct({
  posts: Schema.Array(FoundPost),
  next_cursor: Schema.NullOr(Schema.String),
})

/** `html` is made by the backend, which escapes raw HTML and drops unsafe links. */
export const PublishedPost = Schema.Struct({ ...PostSummary.fields, html: Schema.String })

export const OwnPost = Schema.Struct({
  id: Schema.Number,
  title: Schema.String,
  slug: Schema.String,
  content: Schema.String,
  tags: Schema.Array(Schema.String),
  status: Schema.Literals(['draft', 'published', 'archived']),
  published_at: Schema.NullOr(Schema.String),
  updated_at: Schema.String,
})
export type OwnPost = typeof OwnPost.Type

export const OwnPostPage = Schema.Struct({
  posts: Schema.Array(OwnPost),
  next_cursor: Schema.NullOr(Schema.String),
})

export const PostDraft = Schema.Struct({
  title: Schema.String,
  slug: Schema.String,
  content: Schema.String,
  tags: Schema.Array(Schema.String),
})
export type PostDraft = typeof PostDraft.Type

/** Every query that shows posts carries this tag, so a command that changes one refetches them. */
export const PostsTag = Query.Tag('posts')

export class Blog extends Context.Service<
  Blog,
  {
    listPublished(filter: {
      readonly tag: string | undefined
      readonly cursor: string | undefined
    }): Effect.Effect<typeof PublishedPostPage.Type, ApiError>
    search(input: {
      readonly query: string
      readonly cursor: string | undefined
    }): Effect.Effect<typeof FoundPostPage.Type, ApiError>
    read(slug: string): Effect.Effect<typeof PublishedPost.Type, ApiError>
    listOwn(cursor: string | undefined): Effect.Effect<typeof OwnPostPage.Type, ApiError>
    getOwn(id: number): Effect.Effect<OwnPost, ApiError>
    /** A blank slug lets the backend make one from the title. */
    create(draft: PostDraft): Effect.Effect<OwnPost, ApiError>
    update(id: number, draft: PostDraft): Effect.Effect<OwnPost, ApiError>
    publish(id: number): Effect.Effect<OwnPost, ApiError>
    archive(id: number): Effect.Effect<OwnPost, ApiError>
    delete(id: number): Effect.Effect<void, ApiError>
  }
>()('shared/Blog') {
  static readonly layerHttp = Layer.effect(
    Blog,
    Effect.gen(function* () {
      const client = yield* apiClient

      const send = <A, I>(schema: Schema.Codec<A, I>, request: HttpClientRequest.HttpClientRequest) =>
        client
          .execute(request)
          .pipe(
            Effect.flatMap(HttpClientResponse.schemaBodyJson(schema)),
            orApiError,
          )

      return Blog.of({
        listPublished: ({ tag, cursor }) =>
          send(
            PublishedPostPage,
            HttpClientRequest.get('/blog/posts').pipe(
              HttpClientRequest.setUrlParams({ tag, cursor }),
            ),
          ),
        search: ({ query, cursor }) =>
          send(
            FoundPostPage,
            HttpClientRequest.get('/blog/search').pipe(
              HttpClientRequest.setUrlParams({ q: query, cursor }),
            ),
          ),
        read: (slug) =>
          send(PublishedPost, HttpClientRequest.get(`/blog/posts/${encodeURIComponent(slug)}`)),
        listOwn: (cursor) =>
          send(
            OwnPostPage,
            HttpClientRequest.get('/blog/me/posts').pipe(HttpClientRequest.setUrlParams({ cursor })),
          ),
        getOwn: (id) => send(OwnPost, HttpClientRequest.get(`/blog/me/posts/${id}`)),
        create: ({ slug, ...rest }) =>
          send(
            OwnPost,
            HttpClientRequest.post('/blog/posts').pipe(
              HttpClientRequest.bodyJsonUnsafe(slug.trim() === '' ? rest : { ...rest, slug }),
            ),
          ),
        update: (id, draft) =>
          send(
            OwnPost,
            HttpClientRequest.put(`/blog/posts/${id}`).pipe(
              HttpClientRequest.bodyJsonUnsafe(draft),
            ),
          ),
        publish: (id) => send(OwnPost, HttpClientRequest.post(`/blog/posts/${id}/publish`)),
        archive: (id) => send(OwnPost, HttpClientRequest.post(`/blog/posts/${id}/archive`)),
        delete: (id) =>
          client
            .execute(HttpClientRequest.delete(`/blog/posts/${id}`))
            .pipe(Effect.asVoid, orApiError),
      })
    }),
  )
}
