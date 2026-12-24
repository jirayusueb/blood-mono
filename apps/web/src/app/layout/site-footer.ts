import type { Html } from 'effect/ui/html'

const year = new Date().getFullYear()

export const SiteFooter = <M>(h: Html.H<M>) =>
  h.footer.class('text-muted-foreground text-meta').children(`© ${year} Blog`)
