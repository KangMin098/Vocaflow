// apps/web/src/components/kids/papercut/PaperTrail.tsx
// 진행 = 길 위의 발자국(PLAY_ART_DIRECTION_DESIGN §5.3). 종이 길 띠 위에 활동 하나에 발자국 하나 —
// 지나온 것은 꾹 눌려 강조색, 지금 것은 반짝임, 앞으로 밟을 것은 종이 윤곽. 숫자·선 아이콘 없음.
'use client'
import type { PaperTrailProps } from './contracts'
import { CutPaper } from './CutPaper'
import { Footprint } from './art'
import { wobble } from './PapercutRoot'
import './paper-activity.css'

export function PaperTrail({ activities, index }: PaperTrailProps) {
  const count = activities.length
  return (
    <div className="pc-trail" role="list" aria-label={`${count}개 활동 중 ${Math.min(index + 1, count)}번째`}>
      <CutPaper kind="strip" seed={29} fill="var(--pc-paper)" aspect={7} lift={1} straight className="pc-trail-strip" aria-hidden="true" onPointerDown={event => wobble(event.currentTarget, 'paper-tick')} />
      {activities.map((activity, position) => {
        const state = position < index ? 'done' : position === index ? 'current' : 'next'
        return (
          <span key={activity.id} role="listitem" className={`pc-foot${state === 'current' ? ' pc-glint' : ''}`} data-state={state} data-side={position % 2 ? 'right' : 'left'}
            aria-current={state === 'current' ? 'step' : undefined} aria-label={state === 'done' ? '지나온 활동' : state === 'current' ? '지금 활동' : '다음에 만날 활동'}
            onPointerDown={event => wobble(event.currentTarget, 'paper-tick')}>
            <Footprint size={44} />
          </span>
        )
      })}
    </div>
  )
}
