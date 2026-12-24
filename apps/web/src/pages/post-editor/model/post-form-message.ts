import { Schema } from 'effect'
import { UiSchema } from 'effect/ui'
import { OwnPost } from '@/shared/api'
import { FieldName } from './post-fields'

export const Message = UiSchema.TaggedEnum({
  ChangedField: { name: FieldName, value: Schema.String },
  SubmittedForm: {},
  ClickedPublish: {},
  ClickedArchive: {},
  ClickedDelete: {},
  CancelledDelete: {},
  ConfirmedDelete: {},
  CreatedPost: { post: OwnPost },
  ArchivedPost: {},
  ChangedPost: { post: OwnPost, notice: Schema.String },
  DeletedPost: {},
  FailedChange: { reason: Schema.String },
})
