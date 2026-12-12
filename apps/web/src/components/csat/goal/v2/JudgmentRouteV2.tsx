// apps/web/src/components/csat/goal/v2/JudgmentRouteV2.tsx
'use client'
import { ArrowRight, MessageSquare, Users, Link2, ScanLine } from 'lucide-react'
import { useState } from 'react'
import type { GuideLecture } from '@/lib/csat/lecture/types'
import { GuideLecturePlayer } from '../../lecture/GuideLecturePlayer'
import s from './goal-journey.module.css'
import { judgmentRoute } from './judgment-routes'

/** 길 강의 L5 가 가리키는 판단 단추 키 */
export const L5_PRESENT = ['lesson:route:1', 'lesson:route:2', 'lesson:route:3']

/** Navigation and attention guidance only. No answer or achievement is created. */
export function JudgmentRouteV2({ itemTypes, lecture = null }: { itemTypes: readonly string[]; lecture?: GuideLecture | null }) {
  const [step, setStep] = useState(0)
  const [chosen, setChosen] = useState<string | null>(null)
  const kinds = itemTypes.filter(t => judgmentRoute(t))
  const kind = chosen && kinds.includes(chosen) ? chosen : kinds[0]
  const route = kind ? judgmentRoute(kind) : null
  if (!route) return null
  const Icons = route.family === 'people' ? [Users, MessageSquare, Users] : [ScanLine, Link2, ScanLine]
  return (
    <section
      className={s.section}
      aria-label={`${route.name} 판단 순서`}
      data-testid="judgment-route"
      data-kind={kind}
    >
      {kinds.length > 1 && <div className={s.tabs} aria-label="연습 유형">{kinds.map(t => <button type="button" key={t} aria-pressed={t === kind} onClick={() => { setChosen(t); setStep(0) }}>{judgmentRoute(t)!.name}</button>)}</div>}<h3>{route.name}에서는 이렇게 판단해요</h3>
      {lecture && <GuideLecturePlayer lecture={lecture} present={L5_PRESENT} testid="lecture-l5" />}
      <div className={s.steps}>
        {route.steps.map((label, i) => (
          <button
            type="button"
            key={i}
            className={s.step}
            aria-pressed={step === i}
            onClick={() => setStep(i)}
            data-testid={`judgment-step-${i}`}
            data-lecture-target={lecture ? `lesson:route:${i + 1}` : undefined}
          >
            <small>판단 {i + 1}</small>
            {label}
          </button>
        ))}
      </div>
      <div className={s.diagram} aria-label={route.nodes.join(' → ')}>
        {route.nodes.map((label, i) => {
          const Icon = Icons[i % Icons.length]
          return (
            <div key={i} className="contents">
              <div className={s.node} data-active={step === i}>
                <Icon size={22} aria-hidden="true" />
                {label}
              </div>
              {i < route.nodes.length - 1 && <ArrowRight size={16} aria-hidden="true" />}
            </div>
          )
        })}
      </div>
      <p aria-live="polite" data-testid="judgment-guidance">
        {route.detail[step]}
      </p>
      <p className={s.muted}>판단 순서 안내예요. 눌러 본 것은 풀이·실력 확인으로 세지 않아요.</p>
    </section>
  )
}
