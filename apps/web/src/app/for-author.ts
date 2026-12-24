import { AsyncResult } from 'effect/reactivity'
import type { View } from 'effect/ui'
import type { Html } from 'effect/ui/html'
import { type ApiError, explain } from '@/shared/api'
import type { User } from '@/shared/auth'
import { AppRoute } from '@/shared/config'
import { ButtonLink } from '@/shared/ui/button-link'
import { EmptyPage } from '@/shared/ui/empty-state'
import { LoadFailure } from '@/shared/ui/LoadFailure'

const SessionEndedNotice = <M>(h: Html.H<M>, isWriting: boolean) =>
  h.p
    .key('session-ended')
    .attr('role', 'alert')
    .class('text-destructive text-meta mb-6')
    .children(
      isWriting ? 'Your session has ended. What is on this page is safe: ' : 'Your session has ended. To go on, ',
      h.a
        .class('inline-link tap-area underline')
        .attrs({ href: AppRoute.SignIn.href(), target: '_blank' })
        .children('sign in in a new tab'),
      isWriting ? ', then save it here.' : '.',
    )

/**
 * A page only its author may see. `author` was signed in last: when their session ends by itself the page stays, or
 * unsaved writing would be lost with it.
 */
export const ForAuthor = <M, R>(
  h: Html.H<M>,
  {
    user,
    author,
    isExpected,
    isWriting,
    placeholder,
    page,
  }: {
    user: AsyncResult.AsyncResult<User | null, ApiError>
    author: User | null
    /** This browser is thought to be signed in, though the answer that says who is still on its way. */
    isExpected: boolean
    isWriting: boolean
    placeholder: View.Content<M>
    page: (user: User) => View.Content<M, R>
  },
) =>
  AsyncResult.builder(user)
    .onInitial(() => placeholder)
    .onErrorTag('ApiError', (error, { waiting }) =>
      LoadFailure(h, { props: { reason: explain(error), isTrying: waiting, isWholePage: true } }),
    )
    .onSuccess((signedIn, { waiting }) => {
      if (signedIn !== null) return page(signedIn)
      if (author !== null) return [SessionEndedNotice(h, isWriting), page(author)]
      if (waiting && isExpected) return placeholder
      return EmptyPage(h, {
        title: 'Sign in to write',
        text: 'Your posts are here once you are signed in.',
        action: ButtonLink(h, { href: AppRoute.SignIn.href() }).children('Sign in'),
      })
    })
    .orNull()
