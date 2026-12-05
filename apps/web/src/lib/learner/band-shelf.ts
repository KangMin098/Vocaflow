// apps/web/src/lib/learner/band-shelf.ts
// 구간 서가 규칙(지시함 ⑩-2)의 단일 정본 — 학습자 구간(audience_band) × 자료 연령대(age_band).
//   미취학·초등 = kids·all 만
//   중등       = adult 를 뺀 전부, teen·all 을 앞에
//   고등       = kids 를 기본 목록에서 뺀다(검색은 열림) · adult 제외
//   일반       = kids 를 기본 목록에서 뺀다(검색은 열림) · adult 는 일반만
// 미판정(null) 자료는 어린이 구간에 내보내지 않고, 다른 구간에서는 판정된 자료 뒤에 둔다.

import type { AudienceBand } from '@/lib/learner/audience'

export type AgeBand = 'kids' | 'teen' | 'all' | 'adult'
export type ShelfMode = 'default' | 'search'

const CHILD_BANDS: readonly AudienceBand[] = ['preschool', 'elementary']

/** 이 구간 학습자에게 이 연령대 자료를 보여 줄지. search 는 기본 목록에서 뺀 kids 를 다시 연다. */
export function isOnShelf(
  audience: AudienceBand,
  ageBand: AgeBand | null | undefined,
  mode: ShelfMode = 'default',
): boolean {
  const band = ageBand ?? null
  if (CHILD_BANDS.includes(audience)) return band === 'kids' || band === 'all'
  if (band === 'adult') return audience === 'general'
  if (band === 'kids') return audience === 'middle' || mode === 'search'
  return true
}

/** 정렬 우선순위(작을수록 앞). 구간에서 빠지는 자료는 Infinity. */
export function shelfRank(
  audience: AudienceBand,
  ageBand: AgeBand | null | undefined,
  mode: ShelfMode = 'default',
): number {
  if (!isOnShelf(audience, ageBand, mode)) return Number.POSITIVE_INFINITY
  const band = ageBand ?? null
  switch (audience) {
    case 'preschool':
    case 'elementary':
      return band === 'kids' ? 0 : 1
    case 'middle':
      return band === 'teen' || band === 'all' ? 0 : band === 'kids' ? 1 : 2
    default:
      return band === null ? 2 : band === 'kids' ? 1 : 0
  }
}

/** 구간 서가 목록: 걸러 내고 우선순위로 안정 정렬한다(같은 순위는 들어온 순서 유지). */
export function applyBandShelf<T extends { age_band?: AgeBand | null }>(
  audience: AudienceBand,
  items: readonly T[],
  mode: ShelfMode = 'default',
): T[] {
  return items
    .map((item, i) => ({ item, i, r: shelfRank(audience, item.age_band, mode) }))
    .filter((x) => Number.isFinite(x.r))
    .sort((a, b) => a.r - b.r || a.i - b.i)
    .map((x) => x.item)
}
