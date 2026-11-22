// apps/web/src/lib/factory/source-slots/view.ts
//
// 원천 자리표 화면 데이터 조립 — RPC 결과(admin_source_slot_counts) → judgeTable 입력 → 띠 × 유형 격자.
// 순수 함수다(DB · 시계 없음). 모르는 띠·유형 행은 버리지 않고 세어 화면에 알린다.

import {
  isSlotBand, isSlotType, judgeTable, SLOT_BANDS, SLOT_TYPES,
  type SlotBand, type SlotResult, type SlotType,
} from './definition'

export interface SlotCountRow { band: string; type: string; typed_spans: number | null; all_spans: number | null; used_spans: number | null }

export interface SlotGrid {
  /** `${band}:${type}` → 판정 */
  cells: Map<string, SlotResult>
  used: Map<string, number>
  /** 띠·유형 이름이 정의 밖이라 표에 못 올린 행 수 */
  unknownRows: number
}

export const slotKey = (band: SlotBand, type: SlotType) => `${band}:${type}`

const num = (v: number | null | undefined) => (typeof v === 'number' && Number.isFinite(v) ? v : 0)

/** 수요원 선택 — 'all' 또는 수요원 id. 지금은 자리 계산에 쓰지 않는다(수요원별 필요량 합산은 definition 쪽에서 붙는다). */
export type DemandSelection = 'all' | string

export function buildSlotGrid(
  rows: readonly SlotCountRow[],
  opts: { hasFitMarks?: boolean; demand?: DemandSelection } = {},
): SlotGrid {
  const byKey = new Map<string, { typedSpans: number; allSpans: number; used: number }>()
  let unknownRows = 0
  for (const r of rows) {
    if (!isSlotBand(r.band) || !isSlotType(r.type)) { unknownRows++; continue }
    const k = slotKey(r.band, r.type)
    const prev = byKey.get(k) ?? { typedSpans: 0, allSpans: 0, used: 0 }
    byKey.set(k, { typedSpans: prev.typedSpans + num(r.typed_spans), allSpans: prev.allSpans + num(r.all_spans), used: prev.used + num(r.used_spans) })
  }
  // 띠 안 전체(allSpans)는 유형 무관 값이다 — 행이 없는 자리는 그 띠에서 본 최댓값으로 채운다.
  const bandAll = new Map<SlotBand, number>()
  for (const [k, v] of Array.from(byKey)) {
    const band = k.split(':')[0] as SlotBand
    bandAll.set(band, Math.max(bandAll.get(band) ?? 0, v.allSpans))
  }
  const inputs: { band: SlotBand; type: SlotType; typedSpans: number; allSpans: number }[] = []
  const used = new Map<string, number>()
  for (const band of SLOT_BANDS) {
    for (const type of SLOT_TYPES) {
      const v = byKey.get(slotKey(band, type))
      inputs.push({ band, type, typedSpans: v?.typedSpans ?? 0, allSpans: v?.allSpans ?? bandAll.get(band) ?? 0 })
      used.set(slotKey(band, type), v?.used ?? 0)
    }
  }
  const cells = new Map(judgeTable(inputs, { hasFitMarks: opts.hasFitMarks }).map((r) => [slotKey(r.band, r.type), r]))
  return { cells, used, unknownRows }
}

/** ?band=&type= 검증 — 둘 다 맞아야 선택. */
export function parseSlotSelection(band: unknown, type: unknown): { band: SlotBand; type: SlotType } | null {
  const b = Array.isArray(band) ? band[0] : band
  const t = Array.isArray(type) ? type[0] : type
  return isSlotBand(b) && isSlotType(t) ? { band: b, type: t } : null
}

export interface LedgerGapRow { label: string; expected: number | null; loaded: number | null; missing: number | null }
/** 적재 빠짐 요약 — 빠진 것이 있는 줄만, 많은 순. */
export function summarizeGaps(rows: readonly LedgerGapRow[]): { total: number; items: { label: string; missing: number; expected: number }[] } {
  const items = rows
    .map((r) => ({ label: r.label, missing: num(r.missing), expected: num(r.expected) }))
    .filter((r) => r.missing > 0)
    .sort((a, b) => b.missing - a.missing)
  return { total: items.reduce((n, r) => n + r.missing, 0), items }
}

/** 수요원 최소 모양 — demand-sources.ts 의 DEMAND_SOURCES 가 이 모양을 만족한다. */
export interface DemandSourceLike {
  id: string; name: string
  books: number | null; passagesPerBook: number | null; itemsPerBook: number | null
}

/** ?demand= 검증 — 모르는 id 는 'all'. */
export function parseDemand(v: unknown, sources: readonly DemandSourceLike[]): DemandSelection {
  const d = Array.isArray(v) ? v[0] : v
  return typeof d === 'string' && sources.some((s) => s.id === d) ? d : 'all'
}

/** 계획 값(권 수 · 권당 글 · 권당 문항) 가운데 하나라도 비면 「계획 미정」. */
export const demandPlanUnset = (s: DemandSourceLike) => s.books == null || s.passagesPerBook == null || s.itemsPerBook == null
