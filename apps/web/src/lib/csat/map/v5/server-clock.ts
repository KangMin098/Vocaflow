// apps/web/src/lib/csat/map/v5/server-clock.ts
//
// 목표 도달 관리(v5)의 계산 기준 시각. 화면 확인용으로만 시계를 옮길 수 있다 —
// 운영 빌드(NODE_ENV=production)에서는 환경 변수 CSAT_GOAL_TEST_NOW 를 무시하고 언제나 실제 시각을 쓴다.
// 순수 함수(환경과 실제 시각을 주입받는다).

export const GOAL_TEST_NOW_ENV = 'CSAT_GOAL_TEST_NOW' as const

export function goalNow(env: Record<string, string | undefined> = process.env, real: Date = new Date()): Date {
  const raw = env.NODE_ENV === 'production' ? undefined : env[GOAL_TEST_NOW_ENV]
  if (!raw) return real
  const t = new Date(raw)
  return Number.isNaN(t.getTime()) ? real : t
}
