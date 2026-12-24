import { Effect, Schema } from 'effect'
import { Query } from 'effect/ui'
import { ApiError } from '@/shared/api'
import { Auth, User } from './auth'
import { rememberSignedIn } from './was-signed-in'

/** Commands that start or end a session invalidate this tag. */
export const SessionTag = Query.Tag('session')

export class CurrentUser extends Query.Service<CurrentUser>()('auth/CurrentUser', {
  success: Schema.NullOr(User),
  error: ApiError,
  // Someone who comes back from signing in in another tab should not wait.
  staleTime: ({ value }) => (value === null ? 0 : '1 minute'),
  tags: [SessionTag],
}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const auth = yield* Auth
      return () => auth.currentUser.pipe(Effect.tap((user) => rememberSignedIn(user !== null)))
    }),
  )
}
