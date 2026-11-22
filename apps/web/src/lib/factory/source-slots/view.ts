// apps/web/src/lib/factory/source-slots/view.ts
//
// 원천 자리표 화면 데이터 조립 — RPC 결과(admin_source_slot_counts) → judgeTable 입력 → 띠 × 유형 격자.
// 순수 함수다(DB · 시계 없음). 모르는 띠·유형 행은 버리지 않고 세어 화면에 알린다.

import {
  isSlotBand, isSlotType, judgeTable, SLOT_BANDS, SLOT_TYPES,
  type SlotBand, type SlotResult, type SlotType,
} from './definition'
import { demandNeeded, REUSE_MODES, totalNeeded, withPlan, type PlanOverride, type ReuseMode } from './demand'
import type { DemandSource } from './demand-sources'

export interface SlotCountRow { band: string; type: string; typed_spans: number | null; all_spans: number | null; used_spans: number | null }

/** admin_source_slot_fit_counts() 한 행 — 유형 적합 표시(FIT_RULES) */
export interface SlotFitRow { band: string; type: string; fit_marked: number | null; fit_yes: number | null }

export interface SlotGrid {
  /** `${band}:${type}` → 판정 */
  cells: Map<string, SlotResult>
  used: Map<string, number>
  /** 띠·유형 이름이 정의 밖이라 표에 못 올린 행 수 */
  unknownRows: number
  /** 전체 선택 — 자리마다 합에서 빠진(계획 미정) 수요원 id */
  unsetSources: Map<string, string[]>
  /** 수요원 하나 선택 — 그 수요원의 계획이 없어 필요량을 못 세는 자리 */
  planUnset: Set<string>
  /** 자리마다 적합 표시 — marked = 표시 붙은 구간 · yes = 그 가운데 적합 */
  fits: Map<string, { marked: number; yes: number }>
}

export const slotKey = (band: SlotBand, type: SlotType) => `${band}:${type}`

const num = (v: number | null | undefined) => (typeof v === 'number' && Number.isFinite(v) ? v : 0)

/** 수요원 선택 — 'all'(수요원별 합) 또는 수요원 id(그 수요원 몫). sources 가 없으면 학습 지도 계산 그대로. */
export type DemandSelection = 'all' | string

export function buildSlotGrid(
  rows: readonly SlotCountRow[],
  opts: { hasFitMarks?: boolean; demand?: DemandSelection; sources?: readonly DemandSource[]; fits?: readonly SlotFitRow[]; reuse?: ReuseMode } = {},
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
  // 적합 표시가 있는 자리는 as_type 수 대신 「적합」 수를 보유로 쓴다(유형 미확인 해제).
  const fits = new Map<string, { marked: number; yes: number }>()
  for (const f of opts.fits ?? []) {
    if (!isSlotBand(f.band) || !isSlotType(f.type)) continue
    const k = slotKey(f.band, f.type)
    const prev = fits.get(k) ?? { marked: 0, yes: 0 }
    fits.set(k, { marked: prev.marked + num(f.fit_marked), yes: prev.yes + num(f.fit_yes) })
  }
  const inputs: { band: SlotBand; type: SlotType; typedSpans: number; allSpans: number; hasFitMarks?: boolean }[] = []
  const used = new Map<string, number>()
  for (const band of SLOT_BANDS) {
    for (const type of SLOT_TYPES) {
      const v = byKey.get(slotKey(band, type))
      const f = fits.get(slotKey(band, type))
      const marked = !!f && f.marked > 0
      inputs.push({
        band, type, typedSpans: f && marked ? f.yes : v?.typedSpans ?? 0, allSpans: v?.allSpans ?? bandAll.get(band) ?? 0,
        hasFitMarks: marked ? true : opts.hasFitMarks,
      })
      used.set(slotKey(band, type), v?.used ?? 0)
    }
  }
  const unsetSources = new Map<string, string[]>()
  const planUnset = new Set<string>()
  const sources = opts.sources
  const demand = opts.demand ?? 'all'
  const one = sources && demand !== 'all' ? sources.find((s) => s.id === demand) : undefined
  const neededFor = !sources ? undefined : (band: SlotBand, type: SlotType): number | undefined => {
    const k = slotKey(band, type)
    if (one) {
      const n = demandNeeded(one, band, type)
      if (n == null) { planUnset.add(k); return 0 }
      return n
    }
    const t = totalNeeded(sources, band, type, undefined, opts.reuse)
    if (t.unsetSources.length > 0) unsetSources.set(k, t.unsetSources)
    return t.needed
  }
  const cells = new Map(judgeTable(inputs, { hasFitMarks: opts.hasFitMarks, neededFor }).map((r) => [slotKey(r.band, r.type), r]))
  return { cells, used, unknownRows, unsetSources, planUnset, fits }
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

/** admin_source_demand_plans() 한 행 */
export interface DemandPlanRow {
  demand_id: string; books: number | null; passages_per_book: number | null; items_per_book: number | null
  note: string | null; updated_at: string | null
  /** v2 — 없으면(옛 RPC) confirmed 로 본다 */
  status?: string | null; evidence?: string | null
}

/** 계획 보기 — confirmed = 확정 행만 · proposed = 제안 포함 */
export type PlanView = 'confirmed' | 'proposed'
export const parsePlanView = (v: unknown): PlanView => ((Array.isArray(v) ? v[0] : v) === 'proposed' ? 'proposed' : 'confirmed')
export const planStatusOf = (p: DemandPlanRow): 'proposed' | 'confirmed' => (p.status === 'proposed' ? 'proposed' : 'confirmed')

/** DB 계획 값을 코드 수요원 위에 얹는다(map 은 계획 값을 쓰지 않으므로 그대로). */
export function applyPlans(sources: readonly DemandSource[], plans: readonly DemandPlanRow[], view: PlanView = 'proposed'): DemandSource[] {
  const byId = new Map(plans.filter((p) => view === 'proposed' || planStatusOf(p) === 'confirmed').map((p) => [p.demand_id, p]))
  return sources.map((s) => {
    const p = byId.get(s.id)
    if (!p || s.kind === 'map') return s
    const o: PlanOverride = { books: p.books, passagesPerBook: p.passages_per_book, itemsPerBook: p.items_per_book }
    return withPlan(s, o)
  })
}

export type PlanFormResult =
  | { ok: true; value: { demandId: string; books: number | null; passagesPerBook: number | null; itemsPerBook: number | null; note: string | null; status: 'proposed' | 'confirmed'; evidence: string | null } }
  | { ok: false; error: string }

const PLAN_FIELDS = [['books', '권 수'], ['passagesPerBook', '권당 지문'], ['itemsPerBook', '권당 문항']] as const

/** 계획 폼 검증 — 빈 칸은 null(계획 미정), 숫자는 1..10000 정수만. DB 함수와 같은 범위. */
export function parsePlanForm(get: (k: string) => unknown, knownIds: readonly string[]): PlanFormResult {
  const demandId = String(get('demandId') ?? '')
  if (!knownIds.includes(demandId)) return { ok: false, error: '모르는 수요원입니다' }
  const out: Record<string, number | null> = {}
  for (const [k, label] of PLAN_FIELDS) {
    const raw = String(get(k) ?? '').trim()
    if (raw === '') { out[k] = null; continue }
    if (!/^[0-9]+$/.test(raw)) return { ok: false, error: `${label}: 정수만 넣습니다` }
    const n = Number(raw)
    if (n < 1 || n > 10000) return { ok: false, error: `${label}: 1~10000 사이여야 합니다` }
    out[k] = n
  }
  const note = String(get('note') ?? '').trim()
  const evidence = String(get('evidence') ?? '').trim()
  const status = get('status') === 'confirmed' ? 'confirmed' : 'proposed'
  // 확정은 근거가 있어야 한다 — 근거 없는 확정값은 지어낸 값과 구별되지 않는다.
  if (status === 'confirmed' && !evidence) return { ok: false, error: '확정하려면 근거를 적습니다' }
  return {
    ok: true,
    value: {
      demandId, books: out.books, passagesPerBook: out.passagesPerBook, itemsPerBook: out.itemsPerBook,
      note: note ? note.slice(0, 500) : null, status, evidence: evidence ? evidence.slice(0, 500) : null,
    },
  }
}

/** 「원천」 탭 미판정 요약 — 미판정이 있는 원천만 큰 순 · 합계. */
export function summarizeUnjudged(rows: readonly { source: string; unjudged: number | null }[]): { total: number; items: { source: string; unjudged: number }[] } {
  const items = rows.map((r) => ({ source: r.source, unjudged: num(r.unjudged) })).filter((r) => r.unjudged > 0).sort((a, b) => b.unjudged - a.unjudged)
  return { total: items.reduce((n, r) => n + r.unjudged, 0), items }
}

/** admin_source_slot_settings().reuse_rule 읽기 — 모르는 값은 기본(one_open_book) + known=false. */
export function parseReuseRule(rule: unknown): { mode: ReuseMode; known: boolean } {
  const mode = rule && typeof rule === 'object' ? (rule as { mode?: unknown }).mode : undefined
  return typeof mode === 'string' && (REUSE_MODES as readonly string[]).includes(mode)
    ? { mode: mode as ReuseMode, known: true }
    : { mode: 'one_open_book', known: false }
}
