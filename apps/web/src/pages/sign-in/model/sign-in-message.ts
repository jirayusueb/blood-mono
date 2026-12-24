import { Schema } from 'effect'
import { UiSchema } from 'effect/ui'

export const Password = Schema.Redacted(Schema.String)

export const Message = UiSchema.TaggedEnum({
  ChangedEmail: { value: Schema.String },
  ChangedPassword: { value: Password },
  ToggledPassword: {},
  SubmittedForm: {},
  SignedIn: {},
  FailedSignIn: { reason: Schema.String },
})
