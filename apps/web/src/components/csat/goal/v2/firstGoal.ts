// apps/web/src/components/csat/goal/v2/firstGoal.ts
// 처음 화면에서 고른 등급을 목표로 저장할 본문 — 고3 · 수능 기준이고 등급을 골랐고 다음 수능일을 알 때만.
// 주간 시간은 보내지 않는다(서버 기본값). 고1 · 고2 학력평가 기준은 목표일을 지어내지 않으므로 null(기준만 저장).
import type { Basis } from '@/lib/csat/map/v5/definition'
import { kstDayOf, nextSuneungDate } from '@/lib/csat/suneung-dates'

/** 목표 등급 → 목표 점수(PGoalForm 과 같은 표) */
export const GRADE_TARGET = [90, 80, 70, 60, 50, 40, 30, 20, 0] as const

export const FIRST_GOAL_SAVED = 'csat-goal-first-goal-saved'
export const FIRST_GOAL_NOTICE = '목표일은 수능 날로 잡아 뒀어요 — 계획을 시작할 때 바꿀 수 있어요.'

export function firstGoalBody(basis: Basis, grade: number | null, asOf: string): { target: number; grade: number; exam: 'suneung'; date: string } | null {
  if (basis !== 'kice3' || grade === null || grade < 1 || grade > 9) return null
  const today = kstDayOf(asOf)
  const date = today ? nextSuneungDate(today) : null
  if (!date) return null
  return { target: GRADE_TARGET[grade - 1], grade, exam: 'suneung', date }
}
