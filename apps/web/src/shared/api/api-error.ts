import { Effect, Schema } from 'effect'
import { HttpClientError } from 'effect/http'

export class ApiError extends Schema.TaggedError<ApiError>()('ApiError', {
  /** The backend's name for what went wrong, such as `slug-taken`, or null when it gave none. */
  problem: Schema.NullOr(Schema.String),
  reason: Schema.String,
}) {}

/** RFC 9457 Problem Details. `type` is absent on a 500. */
const ProblemDetails = Schema.Struct({
  type: Schema.optionalKey(Schema.String),
  title: Schema.String,
})

const PROBLEM_PREFIX = 'urn:problem-type:'

const readApiError = (error: HttpClientError.HttpClientError | Schema.SchemaError) => {
  const response = HttpClientError.isHttpClientError(error) ? error.response : undefined
  if (response === undefined) {
    return Effect.succeed(new ApiError({ problem: null, reason: 'The server is not reachable.' }))
  }
  const unnamed = new ApiError({ problem: null, reason: `The server answered ${response.status}.` })
  return response.json.pipe(
    Effect.flatMap(Schema.decodeUnknownEffect(ProblemDetails)),
    Effect.map(({ type, title }) =>
      type?.startsWith(PROBLEM_PREFIX)
        ? new ApiError({ problem: type.slice(PROBLEM_PREFIX.length), reason: title })
        : unnamed,
    ),
    // Something between here and the backend answered, in a shape of its own.
    Effect.orElseSucceed(() => unnamed),
  )
}

export const orApiError = <A, R>(
  request: Effect.Effect<A, HttpClientError.HttpClientError | Schema.SchemaError, R>,
) => Effect.catch(request, (error) => Effect.flatMap(readApiError(error), Effect.fail))

/**
 * What to tell the user about `error`. The backend's own words do for most; a page passes
 * `meanings`, by problem, where it knows better what the user was doing.
 */
export const explain = (error: ApiError, meanings: Readonly<Record<string, string>> = {}) =>
  (error.problem === null ? undefined : meanings[error.problem]) ??
  (error.problem === 'signed-out' ? 'Your session has ended. Sign in again.' : error.reason)
