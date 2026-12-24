import type { Html } from 'effect/ui/html'
import type { OwnPost } from '@/shared/api'
import { Badge } from './badge'

const labels = { draft: 'Draft', published: 'Published', archived: 'Archived' }

export const PostStatus = <M>(h: Html.H<M>, status: OwnPost['status']) =>
  Badge(h, {
    variant: status === 'published' ? 'secondary' : 'outline',
    class: status === 'archived' ? 'text-muted-foreground' : undefined,
  }).children(labels[status])
