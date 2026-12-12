// apps/web/src/lib/admin/band-filter.ts
// 관리자 목록의 구간 필터(?band=, 지시함 ⑦-3) — 구간의 겹치는 칸 범위로 항목을 거른다. 순수 함수.
//
// 칸이 없는(null) 항목은 「전체」에서만 보인다 — 못 잰 것을 어느 구간에도 넣지 않는다.

import { bandById } from '@/lib/curriculum/bands'
import type { AudienceBand } from '@/lib/learner/audience'

/** 구간의 칸 범위(포함). 구간이 없으면(전체) null. */
export function bandRungRange(band: AudienceBand | null): { min: number; max: number } | null {
  const def = bandById(band)
  return def ? { min: def.min, max: def.max } : null
}

/** 칸이 구간 안인가 — 전체(null)는 칸이 없어도 통과, 구간이 있으면 칸이 있고 범위 안이어야 한다. */
export function matchesBand(band: AudienceBand | null, rung: number | null | undefined): boolean {
  const r = bandRungRange(band)
  if (!r) return true
  return typeof rung === 'number' && Number.isFinite(rung) && rung >= r.min && rung <= r.max
}
