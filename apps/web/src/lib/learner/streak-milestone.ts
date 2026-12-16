// apps/web/src/lib/learner/streak-milestone.ts
// 연속 학습일 이정표 — 숫자 하나만 보이던 연속일에 「지금 막 넘은 고비」 또는 「다음 고비까지 남은 날」을 붙인다.

export const STREAK_MILESTONES = [3, 7, 14, 30, 50, 100, 200, 365] as const

export type StreakMilestone =
  | { kind: 'reached'; days: number }
  | { kind: 'next'; target: number; left: number }
  | null

export function streakMilestone(days: number): StreakMilestone {
  if (!Number.isFinite(days) || days <= 0) return null
  const d = Math.floor(days)
  if ((STREAK_MILESTONES as readonly number[]).includes(d)) return { kind: 'reached', days: d }
  const target = STREAK_MILESTONES.find((m) => m > d)
  return target ? { kind: 'next', target, left: target - d } : null
}

export function streakMilestoneLabel(days: number): string | null {
  const m = streakMilestone(days)
  if (!m) return null
  return m.kind === 'reached' ? `${m.days}일 고비를 넘었어요` : `${m.target}일까지 ${m.left}일`
}
