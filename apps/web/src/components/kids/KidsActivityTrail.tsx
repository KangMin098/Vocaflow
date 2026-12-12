// apps/web/src/components/kids/KidsActivityTrail.tsx
import { Check, Gift } from 'lucide-react'
import type { KidsActivity } from './contracts'

import { ACTIVITY_REGISTRY } from './activities/registry'

/** The supplied course cursor, shown as pictures. This is not an interactive skip control. */
export function KidsActivityTrail({ activities, index }: { activities: KidsActivity[]; index: number }) {
  return <div className="kids-progress kids-activity-trail" role="list" aria-label={`${activities.length}개 활동 중 ${index + 1}번째`}>
    {activities.map((activity, position) => {
      const { Icon, name } = ACTIVITY_REGISTRY[activity.kind]
      const current = position === index, done = position < index
      return <span key={activity.id} role="listitem" data-kind={activity.kind} data-active={current} data-done={done} aria-current={current ? 'step' : undefined} aria-label={`${name}, ${done ? '지나온 활동' : current ? '지금 활동' : '다음에 만날 활동'}`}>
        <Icon className="kids-trail-picture" aria-hidden="true" />
        {done && <Check className="kids-trail-done" aria-hidden="true" />}
      </span>
    })}
    {/* 길 끝의 보상: 코스를 다 하면 스티커북에 스티커가 붙는다(진척의 목적지가 보이게) */}
    <span className="kids-trail-goal" data-near={index >= activities.length - 1 || undefined} aria-hidden="true">
      <Gift className="kids-trail-picture" aria-hidden="true" />
    </span>
  </div>
}
