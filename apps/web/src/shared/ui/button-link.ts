import type { Html } from 'effect/ui/html'
import { cn } from '@/shared/lib/utils'
import { buttonVariants } from './button'

/** A link that looks like a button: it goes somewhere, where a button does something. */
export const ButtonLink = <M>(
  h: Html.H<M>,
  { href, variant }: { href: string; variant?: 'default' | 'outline' | 'ghost' },
) => h.a.class(cn(buttonVariants({ variant }), 'max-w-full shrink')).attrs({ 'data-slot': 'button', href })
