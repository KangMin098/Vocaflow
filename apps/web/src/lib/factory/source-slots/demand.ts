// apps/web/src/lib/factory/source-slots/demand.ts
//
// 수요원별 필요량(SOURCE_FINAL_GOAL ★1) — 순수 함수.
//   학습지도(map): 칸 수 × 2권 × 16 ÷ 통과율(definition.neededPassages).
//   시리즈 · 파이프라인: 권수 × 권당 지문 ÷ 통과율 을 그 수요원의 띠 × 유형 자리에 고르게 나눈다(올림 · 「고르게 나눔」 어림).
//   계획 값(권수 · 권당 지문)이 하나라도 없으면 null — 0 으로 세지 않는다(「계획 미정」).
//   전체 = 수요원별 합(null 은 빼고, 빠진 수요원 수를 같이 낸다). 같은 글의 겹쳐 쓰기(reuseWithOthers)는 아직 합에 반영하지 않는다.

import { cellsForSlot, neededPassages, neededPassRate, SLOT_BANDS, SLOT_TYPES, type SlotBand, type SlotType } from './definition'
import type { DemandSource } from './demand-sources'

export type PlanOverride = Partial<Pick<DemandSource, 'books' | 'passagesPerBook' | 'itemsPerBook'>>

/** DB 에 넣은 계획 값이 있으면 코드 값 위에 얹는다(null 이 아닌 값만). */
export function withPlan(source: DemandSource, plan?: PlanOverride | null): DemandSource {
  if (!plan) return source
  const pick = <K extends keyof PlanOverride>(k: K) => (plan[k] ?? source[k]) as DemandSource[K]
  return { ...source, books: pick('books'), passagesPerBook: pick('passagesPerBook'), itemsPerBook: pick('itemsPerBook') }
}

const typesOf = (s: DemandSource): readonly SlotType[] | null =>
  s.types === 'all' ? SLOT_TYPES : s.types && s.types.length > 0 ? s.types : null

/** 한 수요원의 한 자리 필요량. 자리 밖이면 0 · 계획 미정이면 null. */
export function demandNeeded(source: DemandSource, band: SlotBand, type: SlotType, mix?: Parameters<typeof cellsForSlot>[2]): number | null {
  const types = typesOf(source)
  if (!source.bands.includes(band)) return 0
  if (types && !types.includes(type)) return 0
  const pass = neededPassRate(type)
  if (source.kind === 'map') return neededPassages(cellsForSlot(band, type, mix), pass)
  if (source.books == null || source.passagesPerBook == null || !types) return null
  const slots = source.bands.length * types.length
  return Math.ceil((source.books * source.passagesPerBook) / slots / pass.rate)
}

export interface DemandTotal { needed: number; unsetSources: string[] }
/** 겹쳐 쓰기 규칙(admin_source_slot_settings.reuse_rule.mode).
 *  one_open_book = 한 글은 한 권에만 → 수요원별 필요의 합 · shared = 여러 권이 같은 글을 같이 씀 → 최댓값. */
export type ReuseMode = 'one_open_book' | 'shared'
export const REUSE_MODES: readonly ReuseMode[] = ['one_open_book', 'shared']
/** 전체 필요량 = 수요원별 합(shared 면 최댓값). 계획 미정 수요원은 빼고 id 를 남긴다. */
export function totalNeeded(
  sources: readonly DemandSource[], band: SlotBand, type: SlotType,
  mix?: Parameters<typeof cellsForSlot>[2], mode: ReuseMode = 'one_open_book',
): DemandTotal {
  let needed = 0
  const unsetSources: string[] = []
  for (const s of sources) {
    const n = demandNeeded(s, band, type, mix)
    if (n == null) unsetSources.push(s.id)
    else needed = mode === 'shared' ? Math.max(needed, n) : needed + n
  }
  return { needed, unsetSources }
}

/** 수요원 하나의 전 자리 합(요지 한 줄용). 계획 미정이면 null. */
export function demandSum(source: DemandSource, mix?: Parameters<typeof cellsForSlot>[2]): number | null {
  let sum = 0
  for (const b of SLOT_BANDS) for (const t of SLOT_TYPES) {
    const n = demandNeeded(source, b, t, mix)
    if (n == null) return null
    sum += n
  }
  return sum
}
