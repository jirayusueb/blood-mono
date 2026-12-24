import type { IconData } from '../icon'
import { InfoIcon, OctagonXIcon, TriangleAlertIcon } from '../icons'
import { LightbulbIcon, MegaphoneIcon } from '../lucide-icons'

/** The callouts of GitHub and Obsidian: a quote whose first line is `[!NOTE]`. */
export const callouts = {
  note: { label: 'Note', icon: InfoIcon },
  tip: { label: 'Tip', icon: LightbulbIcon },
  important: { label: 'Important', icon: MegaphoneIcon },
  warning: { label: 'Warning', icon: TriangleAlertIcon },
  caution: { label: 'Caution', icon: OctagonXIcon },
} satisfies Record<string, { label: string; icon: IconData }>

export type CalloutKind = keyof typeof callouts

export const calloutKinds = Object.keys(callouts) as ReadonlyArray<CalloutKind>
