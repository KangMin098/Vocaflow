// apps/web/src/components/kids/KidsActivityTrail.tsx
import { BookOpen, Check, Ear, Mic, Pencil, Volume2 } from 'lucide-react'
import type { KidsActivity } from './contracts'

const PRESENTATION = {
  listen: { Icon: Ear, name: '듣고 고르기' },
  trace: { Icon: Pencil, name: '글자 그리기' },
  initial: { Icon: Volume2, name: '첫소리 찾기' },
  repeat: { Icon: Mic, name: '따라 말하기' },
  book: { Icon: BookOpen, name: '그림책 읽기' },
}

/** The supplied course cursor, shown as pictures. This is not an interactive skip control. */
export function KidsActivityTrail({ activities, index }: { activities: KidsActivity[]; index: number }) {
  return <div className="kids-progress kids-activity-trail" role="list" aria-label={`${activities.length}개 활동 중 ${index + 1}번째`}>
    {activities.map((activity, position) => {
      const { Icon, name } = PRESENTATION[activity.kind]
      const current = position === index, done = position < index
      return <span key={activity.id} role="listitem" data-kind={activity.kind} data-active={current} data-done={done} aria-current={current ? 'step' : undefined} aria-label={`${name}, ${done ? '지나온 활동' : current ? '지금 활동' : '다음에 만날 활동'}`}>
        <Icon className="kids-trail-picture" aria-hidden="true" />
        {done && <Check className="kids-trail-done" aria-hidden="true" />}
      </span>
    })}
  </div>
}
