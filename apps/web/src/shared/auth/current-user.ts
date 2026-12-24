import { Effect, Schema } from 'effect'
import { Query } from 'effect/ui'
import { ApiError } from '@/shared/api'
import { Auth, User } from './auth'

/** Commands that start or end a session invalidate this tag. */
export const SessionTag = Query.Tag('session')

export class CurrentUser extends Query.Service<CurrentUser>()('auth/CurrentUser', {
  success: Schema.NullOr(User),
  error: ApiError,
  staleTime: '1 minute',
  tags: [SessionTag],
}) {
  static readonly layer = this.toLayer(
    Effect.gen(function* () {
      const auth = yield* Auth
      return () => auth.currentUser
    }),
  )
}
