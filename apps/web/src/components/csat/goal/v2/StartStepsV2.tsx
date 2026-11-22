// apps/web/src/components/csat/goal/v2/StartStepsV2.tsx
'use client'
//
// 「목표까지」에 처음 온 학습자의 입력 세 걸음 띠 — ① 시험 결과(응답지) → ② 목표(등급) → ③ 기간(목표일 · 주간 시간).
// 걸음마다 상태(끝남 / 지금 / 남음)를 번호 · 모양 · 글자로 함께 보인다(색만으로 전하지 않는다).
// 지금 걸음에만 검정 주 단추 하나 — GoalReachScreen 의 기록(#rec-h) · 목표 입력(#goal-h) 앵커로 간다. 모두 끝나면 그리지 않는다.
import { Check } from 'lucide-react'

import type { GoalReachView } from '@/lib/csat/map/v5/compose'

type Status = 'done' | 'now' | 'todo'

// 차례는 머리의 「오늘 할 일」(nextStepOf: 목표 → 시험 결과)과 같게 — 두 곳이 다른 첫 행동을 말하지 않는다(물음 2 · N 15:23)
const STEPS = [
  { key: 'goal', title: '목표', hint: '오르고 싶은 등급을 골라요', href: '#goal-h', cta: '목표 정하기' },
  { key: 'date', title: '기간', hint: '목표일과 한 주에 쓸 시간을 정해요', href: '#goal-h', cta: '기간 정하기' },
  { key: 'sheet', title: '시험 결과', hint: '푼 시험에서 내가 고른 답을 넣어요', href: '#rec-h', cta: '시험 결과 넣기' },
] as const

const STATUS_WORD: Record<Status, string> = { done: '끝남', now: '지금', todo: '남음' }

export function StartStepsV2({ hasGoal, hasSheet, hasDate }: {
  stage: GoalReachView['stage']
  hasGoal: boolean
  hasSheet: boolean
  hasDate: boolean
}) {
  const done = { sheet: hasSheet, goal: hasGoal, date: hasDate }
  const nowIdx = STEPS.findIndex((s) => !done[s.key])
  if (nowIdx === -1) return null

  return (
    <nav aria-label="시작 세 걸음" data-testid="start-steps" className="rounded-xl border border-[var(--bd)] p-4">
      <ol className="flex flex-wrap gap-3">
        {STEPS.map((s, i) => {
          const status: Status = done[s.key] ? 'done' : i === nowIdx ? 'now' : 'todo'
          return (
            <li
              key={s.key}
              data-step={s.key}
              data-status={status}
              aria-current={status === 'now' ? 'step' : undefined}
              className="flex min-w-[12rem] flex-1 items-start gap-3"
            >
              <span
                aria-hidden="true"
                className={
                  'flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-semibold ' +
                  (status === 'done'
                    ? 'border border-[var(--t1)] text-[var(--t1)]'
                    : status === 'now'
                      ? 'bg-[var(--t1)] text-white'
                      : 'border border-dashed border-[var(--bd)] text-[var(--t2)]')
                }
              >
                {status === 'done' ? <Check size={16} /> : i + 1}
              </span>
              <div className="min-w-0 break-keep">
                <p className={status === 'todo' ? 'text-[var(--t2)]' : 'font-semibold text-[var(--t1)]'}>
                  {i + 1}. {s.title} <span className="text-sm font-normal text-[var(--t2)]">· {STATUS_WORD[status]}{status === 'done' ? ' ✓' : ''}</span>
                </p>
                {status === 'now' && (
                  <>
                    <p className="mt-1 text-sm text-[var(--t2)]">{s.hint}</p>
                    <a
                      href={s.href}
                      data-testid="start-steps-cta"
                      className="mt-2 inline-flex min-h-[44px] items-center rounded-md border border-[var(--bd)] px-4 font-semibold text-[var(--t1)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--p)]"
                    >
                      {s.cta}
                    </a>
                  </>
                )}
              </div>
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
