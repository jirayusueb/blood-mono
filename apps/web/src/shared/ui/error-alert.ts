import type { Html } from 'effect/ui/html'
import { Alert, AlertDescription } from './alert'

export const ErrorAlert = <M>(h: Html.H<M>, reason: string) =>
  Alert(h, { variant: 'destructive' }).children(AlertDescription(h).children(reason))
