// apps/web/src/lib/factory/source-slots/policy.ts
//
// 원천 정책 값 — 정책 저장소가 생기기 전의 임시 규칙(작업 S). 학술 원천은 hold(자리가 모자랄 때만), 나머지는 keep.
// definition.ts 에 넣지 않는다 — 저장소가 생기면 이 파일만 지운다.

import type { SourcePolicy } from './definition'

export const HOLD_SOURCES: ReadonlySet<string> = new Set(['plos', 'europe_pmc', 'frontiers', 'elife'])

export function sourcePolicyOf(source: string): SourcePolicy {
  return HOLD_SOURCES.has(source.trim().toLowerCase()) ? 'hold' : 'keep'
}
