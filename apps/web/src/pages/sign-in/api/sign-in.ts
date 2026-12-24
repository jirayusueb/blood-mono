import { Effect, Schema } from 'effect'
import { Command } from 'effect/ui'
import { type ApiError, explain, PostsTag } from '@/shared/api'
import { Auth, SessionTag } from '@/shared/auth'
import { Message, Password } from '../model/sign-in-message'

const failed = (error: ApiError) => Message.FailedSignIn({ reason: explain(error) })

export class SignIn extends Command.Service<SignIn>()('sign-in/SignIn', {
  args: { email: Schema.String, password: Password },
  success: Message,
  invalidates: () => [SessionTag, PostsTag],
}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const auth = yield* Auth
      return (input) =>
        auth.signIn(input).pipe(Effect.match({ onSuccess: () => Message.SignedIn(), onFailure: failed }))
    }),
  )
}
