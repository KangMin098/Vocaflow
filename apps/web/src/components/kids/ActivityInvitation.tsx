// apps/web/src/components/kids/ActivityInvitation.tsx
import Image from 'next/image'
import { BookOpen, Ear, Mic, Pencil, Play, Volume2 } from 'lucide-react'
import type { KidsActivity } from './contracts'
import { Moru } from './Moru'

const ICONS = { listen: Ear, trace: Pencil, initial: Volume2, repeat: Mic, book: BookOpen }

/** Preview the action, never the answer of an independent listening question. */
export function ActivityInvitation({ activity, onStart, busy }: { activity: KidsActivity; onStart: () => void; busy: boolean }) {
  const Icon = ICONS[activity.kind]
  return <div className="kids-invitation" data-kind={activity.kind} data-testid="kids-activity-invitation">
    <div className="kids-invitation-art" aria-hidden="true">
      <span className="kids-invitation-ring" />
      {activity.kind === 'book' ? <div className="kids-invitation-book"><Image src={activity.pages[0].image} alt="" width={480} height={320} /><BookOpen size={76} /></div> : activity.kind === 'trace' ? <span className="kids-invitation-letter">{activity.letter}</span> : <Moru mood="wonder" className="kids-invitation-companion" />}
      <span className="kids-invitation-token"><Icon size={34} /></span>
    </div>
    <button className="kids-button kids-start" aria-label="안내 듣고 활동 시작" aria-busy={busy} disabled={busy} onClick={onStart}><Play size={65} fill="currentColor" /></button>
  </div>
}
