import { Context, Effect, Layer, Redacted, Schema } from 'effect'
import { HttpClientRequest, HttpClientResponse } from 'effect/http'
import { type ApiError, apiClient, orApiError } from '@/shared/api'

export const User = Schema.Struct({
  id: Schema.Number,
  email: Schema.String,
  name: Schema.String,
})
export type User = typeof User.Type

const SignedIn = Schema.Struct({ user: User })

type Password = Redacted.Redacted<string>

export class Auth extends Context.Service<
  Auth,
  {
    readonly currentUser: Effect.Effect<User | null, ApiError>
    signIn(input: { readonly email: string; readonly password: Password }): Effect.Effect<void, ApiError>
    readonly signOut: Effect.Effect<void, ApiError>
  }
>()('shared/Auth') {
  static readonly layerHttp = Layer.effect(
    Auth,
    Effect.gen(function* () {
      const client = yield* apiClient

      const post = (path: string, body: object = {}) =>
        client
          .execute(HttpClientRequest.post(path).pipe(HttpClientRequest.bodyJsonUnsafe(body)))
          .pipe(Effect.asVoid, orApiError)

      return Auth.of({
        currentUser: client.get('/auth/get-session').pipe(
          Effect.flatMap(HttpClientResponse.schemaBodyJson(Schema.NullOr(SignedIn))),
          Effect.map((session) => session?.user ?? null),
          orApiError,
        ),
        signIn: ({ email, password }) => post('/auth/sign-in/email', { email, password: Redacted.value(password) }),
        signOut: post('/auth/sign-out'),
      })
    }),
  )
}
