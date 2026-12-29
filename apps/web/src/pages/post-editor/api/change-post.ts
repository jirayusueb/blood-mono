import { Effect, Schema } from 'effect'
import { Command } from 'effect/ui'
import { type ApiError, Blog, explain, type OwnPost, PostDraft, PostsTag } from '@/shared/api'
import { SessionTag } from '@/shared/auth'
import type { FieldName } from '../model/post-fields'
import { Message } from '../model/post-form-message'

/** The field to put right for each problem the backend can have with one. */
const fieldAtFault: Readonly<Record<string, FieldName>> = {
  'bad-title': 'title',
  'bad-slug': 'slug',
  'slug-taken': 'slug',
  'slug-locked': 'slug',
  'bad-tags': 'tags',
  'bad-content': 'content',
  'empty-content': 'content',
}

interface Attempted {
  readonly draft?: PostDraft
  /** What was stored before it failed, if anything was. */
  readonly saved?: OwnPost | null
  readonly isNew?: boolean
}

const failed = (error: ApiError, { draft, saved = null, isNew = false }: Attempted = {}) => {
  // The address is made from the title, so without one the backend complains about the address.
  if (error.problem === 'bad-slug' && draft?.title.trim() === '') {
    return Message.FailedChange({ saved, field: 'title', reason: 'A post needs a title.' })
  }
  return Message.FailedChange({
    saved,
    field: fieldAtFault[error.problem ?? ''] ?? null,
    reason: explain(error, {
      'slug-taken': 'Another post already has this address. Choose a different one.',
      ...(draft?.slug.trim() === '' && {
        'bad-slug': isNew
          ? 'No address could be made from this title. Type a short one here, in letters or digits.'
          : 'The address can’t be empty. Type a short one here, in letters or digits.',
      }),
      'edited-elsewhere': 'Not saved, because this post has a newer version.',
      'empty-content': 'A public post needs some content. Write something first.',
    }),
  })
}

/** Every change also asks again who is signed in, so that the page can say when the session has ended. */
const touched = () => [PostsTag, SessionTag]

export class CreatePost extends Command.Service<CreatePost>()('post-editor/CreatePost', {
  args: { draft: PostDraft },
  success: Message,
  invalidates: touched,
}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const blog = yield* Blog
      return ({ draft }) =>
        blog.create(draft).pipe(
          Effect.match({
            onSuccess: (post) => Message.CreatedPost({ post }),
            onFailure: (error) => failed(error, { draft, isNew: true }),
          }),
        )
    }),
  )
}

/** Saves the post, then publishes it when asked to, so what goes public is what is on screen. */
export class SavePost extends Command.Service<SavePost>()('post-editor/SavePost', {
  args: { id: Schema.Number, draft: PostDraft, editedFrom: Schema.String, publish: Schema.Boolean },
  success: Message,
  invalidates: touched,
}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const blog = yield* Blog
      return ({ id, draft, editedFrom, publish }) =>
        Effect.gen(function* () {
          const saved = yield* blog
            .update(id, draft, editedFrom)
            .pipe(Effect.mapError((error) => failed(error, { draft })))
          if (!publish) return Message.ChangedPost({ post: saved, notice: 'Saved.' })
          const post = yield* blog.publish(id).pipe(Effect.mapError((error) => failed(error, { draft, saved })))
          return Message.ChangedPost({ post, notice: 'Published. Everyone can read it now.' })
        }).pipe(Effect.catch(Effect.succeed))
    }),
  )
}

export class ArchivePost extends Command.Service<ArchivePost>()('post-editor/ArchivePost', {
  args: { id: Schema.Number },
  success: Message,
  invalidates: touched,
}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const blog = yield* Blog
      return ({ id }) =>
        blog.archive(id).pipe(
          Effect.match({
            onSuccess: (post) => Message.ArchivedPost({ post }),
            onFailure: (error) => failed(error),
          }),
        )
    }),
  )
}

export class DeleteDraft extends Command.Service<DeleteDraft>()('post-editor/DeleteDraft', {
  args: { id: Schema.Number },
  success: Message,
  invalidates: touched,
}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const blog = yield* Blog
      return ({ id }) =>
        blog
          .delete(id)
          .pipe(Effect.match({ onSuccess: () => Message.DeletedPost(), onFailure: (error) => failed(error) }))
    }),
  )
}
