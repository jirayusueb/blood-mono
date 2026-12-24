import { Effect, Schema } from 'effect'
import { Command } from 'effect/ui'
import { type ApiError, explain, PostsTag } from '@/shared/api'
import { Auth, SessionTag } from '@/shared/auth'
import { Message, Password } from '../model/sign-in-message'

const started = () => Message.StartedSession()

const failed = (error: ApiError) =>
  Message.FailedStart({
    reason: explain(error, {
      'email-taken': 'This email already has an account. Sign in instead.',
    }),
  })

export class SignIn extends Command.Service<SignIn>()('sign-in/SignIn', {
  args: { email: Schema.String, password: Password },
  success: Message,
  invalidates: () => [SessionTag, PostsTag],
}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const auth = yield* Auth
      return (input) =>
        auth.signIn(input).pipe(Effect.match({ onSuccess: started, onFailure: failed }))
    }),
  )
}

export class SignUp extends Command.Service<SignUp>()('sign-in/SignUp', {
  args: { email: Schema.String, name: Schema.String, password: Password },
  success: Message,
  invalidates: () => [SessionTag, PostsTag],
}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const auth = yield* Auth
      return (input) =>
        auth.signUp(input).pipe(Effect.match({ onSuccess: started, onFailure: failed }))
    }),
  )
}
