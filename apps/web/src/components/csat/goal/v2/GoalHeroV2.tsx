// apps/web/src/components/csat/goal/v2/GoalHeroV2.tsx
//
// 학습지도 첫 화면 맨 위(M1 · 물음 1 · 2) — 목표 등급 · 지금 등급 · 남은 거리(등급 계단) · 남은 날 + 오늘 할 일 하나(가장 큰 단추).
// 숫자는 전부 view · goal 에서 바로 계산한다(상수 금지 I5). 등급은 실제 시험 점수로만 말한다 — 없으면 「아직 없음」.
'use client'

import type { GoalReachView } from '@/lib/csat/map/v5/compose'
import type { GoalView } from '@/lib/csat/map/v5/load'
import type { NextStep } from '@/lib/csat/map/v5/next-step'
import { plainText } from '@/lib/csat/map/v5/plain-words'
import { roadOf } from '@/lib/csat/map/v5/goal-evidence'
import s from './goal-journey.module.css'

const GRADES = [1, 2, 3, 4, 5, 6, 7, 8, 9] as const

/** 목표일까지 남은 날(서울 날짜 기준 · 지났으면 0) — 시각은 view.asOf 로 주입 */
export function daysLeft(targetDate: string | null, asOf: string): number | null {
  if (!targetDate) return null
  const end = Date.parse(`${targetDate}T00:00:00+09:00`)
  const now = Date.parse(asOf)
  if (Number.isNaN(end) || Number.isNaN(now)) return null
  return Math.max(0, Math.ceil((end - now) / 86_400_000))
}

/** 도달 표시 말(머리 · 진행 그래프가 같은 말을 쓴다) */
export const REACHED_SAYS = '목표 조건을 모두 채웠어요'
export const REACHED_NEXT_SAYS = '다음 시험 결과로 한 번 더 확인해요.'
/** 점수 조건이 아직인 까닭 — 규칙이 「두 번 · 세 번 연속」 이면 그 말, 아니면 null */
export function scorePendingSays(r: Pick<GoalReachView['reached'], 'scoreMet' | 'scoreRule'>): string | null {
  if (r.scoreMet !== false) return null
  return r.scoreRule === 'three_in_row' ? '시험 결과 세 번 연속 목표 등급' : r.scoreRule === 'two_in_row' ? '시험 결과 두 번 연속 목표 등급' : '시험 결과 목표 등급'
}
/** 등급은 목표에 닿았는데 도달 전 — 남은 것을 한 줄로(채울 자리 · 점수 조건). 남은 것이 없으면 null */
export function gradeMetSays(cellsLeft: number, scorePending: string | null): string | null {
  const left = [cellsLeft > 0 ? `남은 자리 ${cellsLeft}개` : null, scorePending].filter((x): x is string => x !== null)
  return left.length ? `등급은 목표 등급이지만 아직 안정 전이에요 — 남은 것: ${left.join(' · ')}` : null
}

/** 남은 거리 한 줄 — 등급 단계 · 채울 칸 수 */
export function distanceSays(current: number | null, target: number | null, cellsLeft: number, scorePending: string | null = null): string {
  if (target === null) return '목표 등급을 정하면 남은 거리가 보여요.'
  if (current === null) return cellsLeft > 0 ? `남은 자리 ${cellsLeft}개 · 지금 등급은 시험 결과를 넣으면 보여요.` : '지금 등급은 시험 결과를 넣으면 보여요.'
  const steps = current - target
  if (steps <= 0) return gradeMetSays(cellsLeft, scorePending) ?? '지금 등급이 목표 등급이에요.'
  return `${steps}등급 더 올라가면 돼요${cellsLeft > 0 ? ` · 남은 자리 ${cellsLeft}개` : ''}`
}

/** 계획을 아직 시작하지 않았을 때 머리의 단추가 바로 「이 계획으로 시작」 을 누른다(N 15:27 — 시작 단추가 계획 표 아래에 묻혀 막다름) */
export const START_PLAN_SAYS = '추천 계획이 준비됐어요 — 시작하면 이번 주에 풀 꼭지가 바로 아래에 나와요. 고치고 싶으면 아래 계획 표에서 고쳐요.'
export function GoalHeroV2({ view, goal, next, onStartPlan, onChooseBook, busy = false }: { view: GoalReachView; goal: GoalView | null; next: NextStep; onStartPlan?: () => void; onChooseBook?: () => void; busy?: boolean }) {
  const reached = view.stage === 'ready' && view.reached.cellsMet && view.reached.scoreMet === true
  const needsScore = view.stage === 'ready' && view.reached.cellsMet && view.reached.scoreMet !== true
  const step: NextStep = reached || needsScore ? { key: 'sheet', says: reached ? REACHED_NEXT_SAYS : '필요한 자리는 채웠어요. 새 시험의 점수와 응답지를 넣어 목표 등급을 확인해요.', href: '#rec-h', cta: reached ? '다음 시험 결과 넣기' : '시험 결과로 등급 확인' } : next
  const startHere = step.key === 'save_plan' && onStartPlan !== undefined
  const target = view.gap?.targetGrade ?? goal?.targetGrade ?? null
  const current = view.gap?.currentGrade ?? view.current.grade ?? null
  // 남은 자리 = 목표 등급 필수 자리 중 안정 전(roadOf — 길 · 자리 카드 · 점검과 같은 수)
  const cellsLeft = roadOf(view, goal).missing.length
  const days = daysLeft(goal?.targetDate ?? null, view.asOf)
  return (
    <section id="goal-hero" className={`${s.hero} mb-6 scroll-mt-4 border border-[var(--bd)]`} aria-labelledby="hero-h" data-testid="goal-hero" data-current={current ?? ''} data-target={target ?? ''}>
      <h2 id="hero-h" className="sr-only">목표까지 남은 거리</h2>
      <div className="flex flex-wrap items-end gap-x-8 gap-y-3">
        <div><p className="text-sm text-[var(--t2)]">지금</p><p className="text-3xl font-semibold" data-testid="hero-current">{current ? `${current}등급` : '—'}</p></div>
        <div aria-hidden="true" className="pb-2 text-2xl text-[var(--t2)]">→</div>
        <div><p className="text-sm text-[var(--t2)]">목표</p><p className="text-3xl font-semibold" data-testid="hero-target">{target ? `${target}등급` : '—'}</p></div>
        <div className="ml-auto min-w-0 text-right"><p className="text-sm text-[var(--t2)]">목표일까지</p><p className="text-3xl font-semibold" data-testid="hero-days">{days === null ? '—' : `${days}일`}</p></div>
      </div>
      {reached && (
        <div className="mt-4 rounded-md border-2 p-3" style={{ borderColor: '#2E7D5A' }} role="status" data-testid="hero-reached" data-confirm={view.reached.confirm ?? ''}>
          <p className="text-xl font-semibold" style={{ color: '#2E7D5A' }}><span aria-hidden="true">● </span>{REACHED_SAYS}</p>
          <p className="break-keep text-[var(--t2)]">{REACHED_NEXT_SAYS}</p>
        </div>)}
      {/* 등급 계단 — 9 → 1 을 왼쪽에서 오른쪽으로. 지금(●) · 목표(◎) · 사이(채울 길)를 모양 + 글자로(색만으로 말하지 않는다) */}
      <ol className="mt-4 grid grid-cols-9 gap-1" aria-label={`등급 계단: 지금 ${current ?? '없음'} · 목표 ${target ?? '없음'}`} data-testid="hero-stairs">
        {[...GRADES].reverse().map((g, i) => {
          const isCur = g === current
          const isTarget = g === target
          const between = current !== null && target !== null && g < current && g > target
          const done = current !== null && g >= current
          const bg = isTarget ? 'var(--p)' : isCur ? '#2E7D5A' : between ? '#B5803A' : done ? '#2E7D5A33' : 'transparent'
          return (
            <li key={g} className="flex min-w-0 flex-col items-center gap-1" data-grade={g} data-role={isCur ? 'current' : isTarget ? 'target' : between ? 'road' : 'other'}>
              <span className="block w-full rounded-sm border border-[var(--bd)]" style={{ height: `${12 + i * 5}px`, background: bg }} />
              <span className="text-xs text-[var(--t2)]">{isCur ? '● ' : isTarget ? '◎ ' : ''}{g}</span>
            </li>)
        })}
      </ol>
      <p className="mt-3 break-keep font-semibold" data-testid="hero-distance">{reached ? `${REACHED_SAYS} — ${REACHED_NEXT_SAYS}` : distanceSays(current, target, view.reached.cellsMet ? 0 : cellsLeft, view.stage === 'ready' ? scorePendingSays(view.reached) : null)}</p>
      <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-[var(--bd)] pt-4">
        <p className="min-w-0 flex-1 basis-[16rem] break-keep"><span className="text-sm text-[var(--t2)]">오늘 할 일</span><br /><span data-testid="hero-today">{startHere ? onChooseBook ? '먼저 연습할 자리의 이유를 확인하고 교재를 골라요. 고른 교재의 다음 꼭지로 이어져요.' : START_PLAN_SAYS : plainText(step.says)}</span></p>
        {startHere ? <button type="button" onClick={onChooseBook ?? onStartPlan} disabled={busy} data-testid="hero-cta" data-key={step.key} className="inline-flex min-h-[52px] shrink-0 items-center rounded-md bg-[var(--t1)] px-6 text-lg font-semibold text-[var(--bg)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--p)] disabled:opacity-50">{onChooseBook ? '교재 고르고 시작' : '이 계획으로 시작'}</button>
          : <a href={step.href} data-testid="hero-cta" data-key={step.key} className="inline-flex min-h-[52px] shrink-0 items-center rounded-md bg-[var(--t1)] px-6 text-lg font-semibold text-[var(--bg)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--p)]">{step.cta}</a>}
      </div>
    </section>
  )
}
