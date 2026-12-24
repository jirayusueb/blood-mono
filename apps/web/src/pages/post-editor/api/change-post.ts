import { Effect, Schema } from 'effect'
import { Command } from 'effect/ui'
import { type ApiError, Blog, explain, PostDraft, PostsTag } from '@/shared/api'
import { Message } from '../model/post-form-message'

const failed = (error: ApiError) =>
  Message.FailedChange({
    reason: explain(error, {
      'slug-taken': 'Another post already has this address. Choose a different one.',
      'empty-content': 'A public post needs some content. Write something first.',
    }),
  })

export class CreatePost extends Command.Service<CreatePost>()('post-editor/CreatePost', {
  args: { draft: PostDraft },
  success: Message,
  invalidates: () => [PostsTag],
}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const blog = yield* Blog
      return ({ draft }) =>
        blog.create(draft).pipe(
          Effect.match({
            onSuccess: (post) => Message.CreatedPost({ post }),
            onFailure: failed,
          }),
        )
    }),
  )
}

/** Saves the post, then publishes it when asked to, so what goes public is what is on screen. */
export class SavePost extends Command.Service<SavePost>()('post-editor/SavePost', {
  args: { id: Schema.Number, draft: PostDraft, publish: Schema.Boolean },
  success: Message,
  invalidates: () => [PostsTag],
}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const blog = yield* Blog
      return ({ id, draft, publish }) =>
        Effect.gen(function* () {
          const saved = yield* blog.update(id, draft).pipe(Effect.mapError(failed))
          if (!publish) return Message.ChangedPost({ post: saved, notice: 'Saved.' })
          const post = yield* blog.publish(id).pipe(Effect.mapError(failed))
          return Message.ChangedPost({ post, notice: 'Published. Everyone can read it now.' })
        }).pipe(Effect.catch(Effect.succeed))
    }),
  )
}

export class ArchivePost extends Command.Service<ArchivePost>()('post-editor/ArchivePost', {
  args: { id: Schema.Number },
  success: Message,
  invalidates: () => [PostsTag],
}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const blog = yield* Blog
      return ({ id }) =>
        blog.archive(id).pipe(
          Effect.match({
            onSuccess: () => Message.ArchivedPost(),
            onFailure: failed,
          }),
        )
    }),
  )
}

export class DeleteDraft extends Command.Service<DeleteDraft>()('post-editor/DeleteDraft', {
  args: { id: Schema.Number },
  success: Message,
  invalidates: () => [PostsTag],
}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const blog = yield* Blog
      return ({ id }) =>
        blog.delete(id).pipe(
          Effect.match({ onSuccess: () => Message.DeletedPost(), onFailure: failed }),
        )
    }),
  )
}
