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
