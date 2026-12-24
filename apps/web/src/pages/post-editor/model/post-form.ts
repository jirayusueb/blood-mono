import { Schema } from 'effect'
import { Router } from 'effect/ui'
import { OwnPost } from '@/shared/api'
import { FieldName, Fields, fieldsOf } from './post-fields'

/** What the form knows between two messages. */
export const PostFormModel = Schema.Struct({
  ...Fields.fields,
  saved: Fields,
  /** The newest version the backend is known to have. */
  post: Schema.NullOr(OwnPost),
  showsMarkdown: Schema.Boolean,
  /** Why it shows Markdown without being asked: the page editor would change the text, or didn't load. */
  whyMarkdown: Schema.NullOr(Schema.Literals(['unsafe', 'missing'])),
  isEditorOpen: Schema.Boolean,
  looksTheSameToReaders: Schema.Boolean,
  /** Held from the press, so a shortcut can't start the same work twice. */
  isBusy: Schema.Boolean,
  isSettling: Schema.Boolean,
  leaving: Schema.optional(Router.Attempt),
  /** Chosen in the dialog on leaving. What was typed must not come back with the Back button. */
  isDiscarded: Schema.Boolean,
  confirmingDelete: Schema.Boolean,
  notice: Schema.NullOr(Schema.String),
  error: Schema.NullOr(Schema.String),
  fieldAtFault: Schema.NullOr(FieldName),
})
export type PostFormModel = typeof PostFormModel.Type

/** Not public yet, saved or not. */
export const isDraft = (post: OwnPost | null) => post === null || post.status === 'draft'

export const openedWith = (post: OwnPost | null): PostFormModel => ({
  ...fieldsOf(post),
  saved: fieldsOf(post),
  post,
  showsMarkdown: false,
  whyMarkdown: null,
  isEditorOpen: false,
  looksTheSameToReaders: true,
  isBusy: false,
  isSettling: false,
  isDiscarded: false,
  confirmingDelete: false,
  notice: null,
  error: null,
  fieldAtFault: null,
})

/** After the Back button. The work that would end `isBusy` stopped with the page. */
export const restored = (model: PostFormModel): PostFormModel => ({
  ...model,
  ...(model.isDiscarded && model.saved),
  isDiscarded: false,
  isBusy: false,
  isSettling: false,
  leaving: undefined,
  confirmingDelete: false,
  notice: null,
})

export const working = { isBusy: true, notice: null, error: null, fieldAtFault: null } as const

/** What was typed, without the rest of the form. */
export const typedIn = ({ title, slug, content, tags }: Fields): Fields => ({ title, slug, content, tags })

/**
 * The backend tidies the address and the tags, so show what it stored. The text it keeps as it is, and more may have
 * been written since.
 */
export const afterSave = (model: PostFormModel, post: OwnPost): PostFormModel => ({
  ...model,
  ...fieldsOf(post),
  post,
  content: model.content,
  saved: fieldsOf(post),
  // With nothing left to lose, there is no more to ask.
  leaving: model.content === post.content ? undefined : model.leaving,
})

export const savedNotice = (notice: string, model: Fields, post: OwnPost) =>
  model.content === post.content ? notice : `${notice} What you typed since isn’t saved yet.`
