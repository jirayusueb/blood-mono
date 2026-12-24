import type { Html } from 'effect/ui/html'

export const Loading = <M>(h: Html.H<M>) => h.p.class('text-muted-foreground').children('Loading…')
