import { Option } from 'effect'
import { AsyncResult } from 'effect/reactivity'

/** A refresh that fails leaves what was already on screen. */
export const lastKnown = <A, E>(result: AsyncResult.AsyncResult<A, E>): AsyncResult.AsyncResult<A, E> =>
  AsyncResult.isFailure(result) ? Option.getOrElse(result.previousSuccess, () => result) : result
