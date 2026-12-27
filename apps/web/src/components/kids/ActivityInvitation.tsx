// apps/web/src/components/kids/ActivityInvitation.tsx
import { flatArt } from '@/lib/play-content/flat-art'
import Image from 'next/image'
import { BookOpen, Play } from 'lucide-react'
import type { KidsActivity } from './contracts'
import { Moru } from './Moru'

import { ACTIVITY_REGISTRY } from './activities/registry'
import { usePaperScreen } from './papercut/screen-context'
import { PaperInvitation } from './papercut/PaperFrame'

/** Preview the action, never the answer of an independent listening question. */
export function ActivityInvitation({ activity, onStart, busy }: { activity: KidsActivity; onStart: () => void; busy: boolean }) {
  const paper = usePaperScreen() !== null
  const Icon = ACTIVITY_REGISTRY[activity.kind].Icon
  if (paper) return <PaperInvitation activity={activity} onStart={onStart} busy={busy} />
  return <div className="kids-invitation" data-kind={activity.kind} data-testid="kids-activity-invitation">
    <div className="kids-invitation-art" aria-hidden="true">
      <span className="kids-invitation-ring" />
      {activity.kind === 'book' ? <div className="kids-invitation-book"><Image src={flatArt(activity.pages[0].image)} alt="" width={480} height={320} /><BookOpen size={76} /></div> : activity.kind === 'trace' ? <span className="kids-invitation-letter">{activity.letter}</span> : <Moru mood="wonder" className="kids-invitation-companion" />}
      <span className="kids-invitation-token"><Icon size={34} /></span>
    </div>
    <button className="kids-button kids-start" aria-label="안내 듣고 활동 시작" aria-busy={busy} disabled={busy} onClick={onStart}><Play size={65} fill="currentColor" /></button>
  </div>
}
