// apps/web/src/lib/csat/map/v5/engine.ts
//
// 학습지도 계산 엔진 전환 스위치. v4 경로는 지우지 않는다 — 스위치가 v5 일 때만 v5 화면 · 계산을 연다.
// 값은 서버 환경 변수 CSAT_MAP_ENGINE(`v4` | `v5`). 없거나 다른 값이면 v4. 실제 학습자 공개 전환은 사용자 결정이다(이 스위치의 기본값을 바꾸지 않는다).

export type MapEngine = 'v4' | 'v5'
export const MAP_ENGINE_ENV = 'CSAT_MAP_ENGINE' as const

/** env 는 주입할 수 있다(테스트). 기본은 process.env */
export function mapEngine(env: Record<string, string | undefined> = process.env): MapEngine {
  return env[MAP_ENGINE_ENV] === 'v5' ? 'v5' : 'v4'
}
export const isV5 = (env?: Record<string, string | undefined>) => mapEngine(env) === 'v5'

/**
 * 「고3 · 수능 기준만으로 먼저 연다」(S41 · 학평 화면 권리를 정하기 전에 켤 수 있는 안). 서버 환경 변수 CSAT_GOAL_KICE3_ONLY=1 일 때만 켜진다 — 기본 꺼짐.
 * 켜면: 기준은 늘 고3 · 수능(고1 · 고2 기준 고르기 · 목표 · 제안을 숨기고 서버도 받지 않는다) · 응답지 회차 목록에서 고1 · 고2 학력평가를 뺀다 ·
 * 「분석할 문항」 에서 학력평가 문항 화면으로 가는 링크를 내지 않는다(고3 학력평가 포함). 응답지 저장 · 칸 계산 규칙은 그대로다.
 */
export const KICE3_ONLY_ENV = 'CSAT_GOAL_KICE3_ONLY' as const
export const kice3Only = (env: Record<string, string | undefined> = process.env) => env[KICE3_ONLY_ENV] === '1'
