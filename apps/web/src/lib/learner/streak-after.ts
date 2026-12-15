// apps/web/src/lib/learner/streak-after.ts
// 이 세션을 마치면 며칠째 연속인가 — 완료 화면 배지용. 모르면 null(배지를 숨긴다).
// 오늘 이미 활동이 있으면 그대로, 없으면 이 세션이 오늘을 채우므로 +1.

/** 순수 계산 — growth-stats 결과에서 이어질 연속일을 낸다. */
export function streakAfterFrom(growth: {
  streak: number
  activityUnavailable: boolean
  days28: ReadonlyArray<{ minutes: number; words: number; reviews: number }>
} | null): number | null {
  if (!growth || growth.activityUnavailable) return null
  const today = growth.days28.at(-1)
  if (!today) return null
  return today.minutes > 0 || today.words > 0 || today.reviews > 0 ? growth.streak : growth.streak + 1
}

/** 서버 전용 — 조회 실패는 null. growth-stats 는 React cache 를 쓰므로 지연 import(페이지 시험 환경 보호). */
export async function fetchStreakAfter(): Promise<number | null> {
  const growth = await import('@/lib/learner/growth-stats').then((m) => m.fetchGrowthStats()).catch(() => null)
  return streakAfterFrom(growth)
}
