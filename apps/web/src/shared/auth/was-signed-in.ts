import { Effect } from 'effect'

const KEY = 'was-signed-in'

/** Whether this browser was signed in when last asked: a guess for the layout until the server answers, not a right. */
export const wasSignedIn = Effect.try(() => localStorage.getItem(KEY) !== null).pipe(Effect.orElseSucceed(() => false))

/** A browser that allows no storage only loses the guess. */
export const rememberSignedIn = (isSignedIn: boolean) =>
  Effect.ignore(Effect.try(() => (isSignedIn ? localStorage.setItem(KEY, 'yes') : localStorage.removeItem(KEY))))
