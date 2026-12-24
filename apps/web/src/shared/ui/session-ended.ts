import type { Html } from 'effect/ui/html'
import { AppRoute } from '@/shared/config'
import { ButtonLink } from './button-link'
import { EmptyState } from './empty-state'

/** In place of the author's posts, for a session that ended while they were away. */
export const SessionEnded = <M>(h: Html.H<M>) =>
  EmptyState(h, {
    title: 'Your session has ended',
    text: 'Your posts are safe. Sign in again to see them.',
    action: ButtonLink(h, { href: AppRoute.SignIn.href() }).children('Sign in'),
  })
