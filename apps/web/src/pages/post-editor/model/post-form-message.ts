import { Schema } from 'effect'
import { Router, UiSchema } from 'effect/ui'
import { OwnPost } from '@/shared/api'
import { FieldName } from './post-fields'

export const Message = UiSchema.TaggedEnum({
  ChangedField: { name: FieldName, value: Schema.String },
  SwitchedView: {},
  OpenedEditor: {},
  /** Some time after the last change: whether readers will see the text as the page editor shows it. */
  ComparedWithReaders: { isSame: Schema.Boolean },
  MissedEditor: {},
  SubmittedForm: {},
  ClickedPublish: {},
  ClickedArchive: {},
  ClickedDelete: {},
  CancelledDelete: {},
  ConfirmedDelete: {},
  CreatedPost: { post: OwnPost },
  ArchivedPost: { post: OwnPost },
  ChangedPost: { post: OwnPost, notice: Schema.String },
  /** The post was loaded again. */
  BroughtPost: { post: OwnPost },
  DeletedPost: {},
  MovedFocus: {},
  /** Long enough after a change of status that a press is meant for the button now there. */
  Settled: {},
  /** The page editor would change what the text says. */
  FoundUnsafeMarkdown: {},
  TriedToLeave: { attempt: Router.Attempt },
  ChoseToStay: {},
  ChoseToLeave: {},
  FailedChange: { reason: Schema.String, field: Schema.NullOr(FieldName), saved: Schema.NullOr(OwnPost) },
})
