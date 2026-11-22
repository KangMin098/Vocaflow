// apps/web/src/lib/factory/source-slots/view.ts
//
// 원천 자리표 화면 데이터 조립 — RPC 결과(admin_source_slot_counts) → judgeTable 입력 → 띠 × 유형 격자.
// 순수 함수다(DB · 시계 없음). 모르는 띠·유형 행은 버리지 않고 세어 화면에 알린다.

import {
  isSlotBand, isSlotType, judgeTable, NEIGHBOR_TYPES, SLOT_BAND_LABEL, SLOT_BANDS, SLOT_TYPES, slotTypeLabel,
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
  // 대상 밖(out) 칸은 계획이 있어도 주문이 서지 않는다 — 「계획 미정」 줄을 달지 않는다(화면 소음).
  for (const [k, r] of Array.from(cells)) {
    if (r.verdict === 'out') { unsetSources.delete(k); planUnset.delete(k) }
  }
  return { cells, used, unknownRows, unsetSources, planUnset, fits }
}

/** ?band=&type= 검증 — 둘 다 맞아야 선택. */
export function parseSlotSelection(band: unknown, type: unknown): { band: SlotBand; type: SlotType } | null {
  const b = Array.isArray(band) ? band[0] : band
  const t = Array.isArray(type) ? type[0] : type
  return isSlotBand(b) && isSlotType(t) ? { band: b, type: t } : null
}

export interface LedgerGapRow { label: string; expected: number | null; loaded: number | null; missing: number | null }

/** 머리 한 줄(쉬운 말) — 원천 탭과 같은 숫자가 되도록 admin_source_yield 의 articles · judged · unjudged 합으로 만든다.
 *  ⚠️ ledger_gaps 「전체 원장」 줄의 loaded/missing 은 「원장에 실림/안 실림」이라 판정 끝/미판정과 뜻이 다르다
 *  (2026-11-22 그 줄로 만들었다가 판정 끝 · 안 읽음이 거꾸로 보였다). 행이 없으면 null. */
export function plainLedgerHeadline(
  rows: readonly { articles: number | null; judged: number | null; unjudged: number | null }[],
): { total: number; judged: number; unread: number } | null {
  if (rows.length === 0) return null
  return rows.reduce(
    (a, r) => ({ total: a.total + num(r.articles), judged: a.judged + num(r.judged), unread: a.unread + num(r.unjudged) }),
    { total: 0, judged: 0, unread: 0 },
  )
}

/** 함께 씀(neighbor) 칸의 까닭 한 줄 — 「주제 · 요지 구간 함께 씀 +n」. 이웃 판정이 아니면 null. */
export function neighborReason(r: { type: SlotType; verdict: string; neighborHave: number }): string | null {
  if (r.verdict !== 'neighbor') return null
  const ns = NEIGHBOR_TYPES[r.type]
  if (!ns?.length) return null
  return `${ns.map((t) => slotTypeLabel(t)).join(' · ')} 구간 함께 씀 +${r.neighborHave.toLocaleString()}`
}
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

/* ───────── 주문(작업 S 3단계) ───────── */

export type OrderKind = 'read' | 'write'
/** 주문 상태(표 CHECK) — queued · running · done · stopped. 멈춤은 stopped 하나다. */
export const ORDER_OPEN_STATUSES: ReadonlySet<string> = new Set(['queued', 'running'])
export const ORDER_STATUS_LABEL: Record<string, string> = {
  queued: '대기', running: '진행 중', done: '끝', stopped: '멈춤',
}
/** 읽기 주문의 멈춤 조건 — 일꾼이 지킨다. 화면은 보여 주기만 한다. */
export const READ_ORDER_STOP_RULE = '통과율 60% 미만 두 번이면 멈춤'

/** admin_source_slot_orders() 한 행(created_at 최신순) */
export interface SlotOrderRow {
  id: string; kind: string; band: string; type: string; source: string | null
  target_count: number | null; status: string
  stop_rule: unknown; progress: unknown; result: unknown
  note: string | null; created_by?: string | null; created_at: string | null; updated_at: string | null
}

/** 진행 수 = progress.done(실행기가 쓰는 열쇠). 없거나 숫자가 아니면 0. */
export function orderDone(o: Pick<SlotOrderRow, 'progress'>): number {
  const d = o.progress && typeof o.progress === 'object' ? (o.progress as Record<string, unknown>).done : undefined
  const n = typeof d === 'string' ? Number(d) : d
  return typeof n === 'number' && Number.isFinite(n) && n > 0 ? n : 0
}

/** 결과 jsonb 한 줄 — 문자열이면 그대로, 객체면 「열쇠 값」을 이어 붙인다(최대 4개). */
export function orderResultText(result: unknown): string {
  if (result == null) return '—'
  if (typeof result === 'string') return result || '—'
  if (typeof result !== 'object') return String(result)
  const parts = Object.entries(result as Record<string, unknown>).slice(0, 4)
    .map(([k, v]) => `${k} ${typeof v === 'object' && v !== null ? JSON.stringify(v) : String(v)}`)
  return parts.length ? parts.join(' · ') : '—'
}

/** 판정 → 낼 수 있는 주문 종류. read · write 만 주문이 선다. */
export const orderKindFor = (verdict: string): OrderKind | null => (verdict === 'read' ? 'read' : verdict === 'write' ? 'write' : null)

/** 기본 편수 = 모자람(필요 − 보유 · 0 미만은 0). */
export const defaultOrderCount = (r: { needed: number; have: number }) => Math.max(0, r.needed - r.have)

/** 자리마다 열린 주문 수(대기 · 진행 중). */
export function openOrdersBySlot(rows: readonly SlotOrderRow[]): Map<string, number> {
  const m = new Map<string, number>()
  for (const o of rows) {
    if (!ORDER_OPEN_STATUSES.has(o.status) || !isSlotBand(o.band) || !isSlotType(o.type)) continue
    const k = slotKey(o.band, o.type)
    m.set(k, (m.get(k) ?? 0) + 1)
  }
  return m
}

/** 끝난 write 주문 한 건의 통과 글 수 — result.passed → result.done → progress.done 차례(숫자 아님 · 음수는 0). */
export function writtenPassed(o: Pick<SlotOrderRow, 'result' | 'progress'>): number {
  const num = (v: unknown) => { const n = typeof v === 'string' ? Number(v) : v; return typeof n === 'number' && Number.isFinite(n) && n > 0 ? n : null }
  const r = o.result && typeof o.result === 'object' ? (o.result as Record<string, unknown>) : {}
  return num(r.passed) ?? num(r.done) ?? orderDone(o)
}

/** 자리별 「써서 채움 진행」 — 끝난(done) write 주문의 통과 글 합. 원장 길 밖이라 보유에는 더하지 않는다(따로 보인다). */
export function writtenBySlot(rows: readonly SlotOrderRow[]): Map<string, number> {
  const m = new Map<string, number>()
  for (const o of rows) {
    if (o.kind !== 'write' || o.status !== 'done' || !isSlotBand(o.band) || !isSlotType(o.type)) continue
    const n = writtenPassed(o)
    if (!n) continue
    const k = slotKey(o.band, o.type)
    m.set(k, (m.get(k) ?? 0) + n)
  }
  return m
}

/** 주문 열 요약 — 상태별 수 · 열린 주문의 남은 편수. */
export function summarizeOrders(rows: readonly SlotOrderRow[]): { byStatus: Record<string, number>; open: number; openRemaining: number } {
  const byStatus: Record<string, number> = {}
  let open = 0
  let openRemaining = 0
  for (const o of rows) {
    byStatus[o.status] = (byStatus[o.status] ?? 0) + 1
    if (ORDER_OPEN_STATUSES.has(o.status)) {
      open++
      openRemaining += Math.max(0, num(o.target_count) - orderDone(o))
    }
  }
  return { byStatus, open, openRemaining }
}

/** 읽기 주문 원천 후보 — 미판정 큰 순(최대 n). */
export const readOrderSources = (rows: readonly { source: string; unjudged: number | null }[], n = 8) =>
  summarizeUnjudged(rows).items.slice(0, n)

/** 원천별 띠 분포 — RPC admin_source_band_mix 행(source · exam_band · band_fit · n) → 원천마다 { sample(판정된 구간 전체) · fit(띠별 in·edge 수) }. */
export interface SourceBandMix { sample: number; fit: Partial<Record<SlotBand, number>> }
export function bandMixBySource(rows: readonly { source: string | null; exam_band: string | null; band_fit: string | null; n: number | null }[]): Map<string, SourceBandMix> {
  const m = new Map<string, SourceBandMix>()
  for (const r of rows) {
    if (!r.source) continue
    const n = Number(r.n) || 0
    const x = m.get(r.source) ?? { sample: 0, fit: {} }
    x.sample += n
    if ((r.band_fit === 'in' || r.band_fit === 'edge') && isSlotBand(r.exam_band)) x.fit[r.exam_band] = (x.fit[r.exam_band] ?? 0) + n
    m.set(r.source, x)
  }
  return m
}

export interface ReadSourceChoice { source: string; unjudged: number; sample: number; share: number | null; mixText: string; smallSample: boolean }
/** 띠 분포 표본이 이보다 작으면 「표본 적음」 — 비율이 커도 충분한 원천 뒤로(olh 표본 5 · 80% 가 앞서지 않게). */
export const MIN_MIX_SAMPLE = 30
/** 그 띠의 맞는 구간 비율 · 표본 · 「띠 모름」(판정 구간 0). */
export function bandShare(mix: SourceBandMix | undefined, band: SlotBand): number | null {
  return mix && mix.sample > 0 ? (mix.fit[band] ?? 0) / mix.sample : null
}
const pct = (v: number) => `${Math.round(v * 100)}%`
/**
 * 읽기 주문 원천 후보 — 미판정이 남은 원천을 「그 자리 띠에 맞는 비율」 큰 순으로(같으면 미판정 큰 순), 띠 모름은 맨 뒤.
 * 표본 MIN_MIX_SAMPLE 미만은 「표본 적음」으로 충분한 원천 뒤 · 띠 모름 앞.
 * 미판정이 많다고 그 띠 원천이 아니다(voa 100 → 띠 밑 83 · 통과 0) — 그래서 비율이 먼저다.
 */
export function rankReadSources(yieldRows: readonly { source: string; unjudged: number | null }[], mix: Map<string, SourceBandMix>, band: SlotBand, n = 8): ReadSourceChoice[] {
  const items = summarizeUnjudged(yieldRows).items.map((it) => {
    const m = mix.get(it.source)
    const share = bandShare(m, band)
    const mixText = !m || m.sample === 0 ? '띠 모름'
      : `${(['hak1', 'hak2', 'top'] as const).map((b) => `${SLOT_BAND_LABEL[b]} ${pct((m.fit[b] ?? 0) / m.sample)}`).join(' · ')} · 표본 ${m.sample.toLocaleString()}${m.sample < MIN_MIX_SAMPLE ? ' (표본 적음)' : ''}`
    const smallSample = share != null && (m?.sample ?? 0) < MIN_MIX_SAMPLE
    return { source: it.source, unjudged: it.unjudged, sample: m?.sample ?? 0, share, mixText, smallSample }
  })
  const tier = (x: ReadSourceChoice) => (x.share == null ? 2 : x.smallSample ? 1 : 0)
  items.sort((a, b) => tier(a) - tier(b) || (b.share ?? 0) - (a.share ?? 0) || b.unjudged - a.unjudged)
  return items.slice(0, n)
}

export type OrderFormResult =
  | { ok: true; value: { kind: OrderKind; band: SlotBand; type: SlotType; source: string | null; targetCount: number; note: string | null; stopRule: StopRule | null } }
  | { ok: false; error: string }

/** 멈춤 기준 — DB 표 기본과 같다(통과율 60% 미만이 2번 연속이면 멈춤). */
export interface StopRule { min_pass_rate: number; max_fail_rounds: number }
export const DEFAULT_STOP_PCT = 60
export const DEFAULT_STOP_ROUNDS = 2

/** 주문 폼 검증 — 읽기는 원천 필수 · 편수 1~5000(표 CHECK 와 같음) · 멈춤 기준 통과율 0~100% · 연속 실패 1~5.
 *  멈춤 기준이 기본값(빈 칸 포함)이면 null — DB 표 기본을 쓴다. */
export function parseOrderForm(get: (k: string) => unknown): OrderFormResult {
  const kind = get('kind')
  if (kind !== 'read' && kind !== 'write') return { ok: false, error: '주문 종류가 없습니다' }
  const band = get('band'); const type = get('type')
  if (!isSlotBand(band) || !isSlotType(type)) return { ok: false, error: '자리가 맞지 않습니다' }
  const source = String(get('source') ?? '').trim()
  if (kind === 'read' && !source) return { ok: false, error: '읽기 주문은 원천을 고릅니다' }
  const raw = String(get('targetCount') ?? '').trim()
  if (!/^[0-9]+$/.test(raw)) return { ok: false, error: '편수는 정수입니다' }
  const n = Number(raw)
  if (n < 1 || n > 5000) return { ok: false, error: '편수는 1~5000 입니다' }
  const pctRaw = String(get('stopPct') ?? '').trim()
  const roundsRaw = String(get('stopRounds') ?? '').trim()
  const pct = pctRaw === '' ? DEFAULT_STOP_PCT : Number(pctRaw)
  const rounds = roundsRaw === '' ? DEFAULT_STOP_ROUNDS : Number(roundsRaw)
  if (!Number.isFinite(pct) || pct < 0 || pct > 100) return { ok: false, error: '멈춤 통과율은 0~100% 입니다' }
  if (!Number.isInteger(rounds) || rounds < 1 || rounds > 5) return { ok: false, error: '연속 실패 횟수는 1~5 정수입니다' }
  const stopRule = pct === DEFAULT_STOP_PCT && rounds === DEFAULT_STOP_ROUNDS ? null : { min_pass_rate: pct / 100, max_fail_rounds: rounds }
  const note = String(get('note') ?? '').trim()
  return {
    ok: true,
    value: { kind, band, type, source: kind === 'read' ? source : null, targetCount: n, note: note ? note.slice(0, 500) : null, stopRule },
  }
}

/* ───────── 17:03 검수 — 원천 묶음 · 모자람 나눔 ───────── */

/** 원천 묶음 — 논문(학술 4) · 위키뉴스 · 수집(나머지). */
export type SourceGroup = 'paper' | 'wikinews' | 'collected'
export const SOURCE_GROUPS: readonly SourceGroup[] = ['paper', 'wikinews', 'collected']
export const SOURCE_GROUP_LABEL: Record<SourceGroup, string> = { paper: '논문', wikinews: '위키뉴스', collected: '수집' }
const PAPER_SOURCES = new Set(['plos', 'europe_pmc', 'frontiers', 'elife'])
export function sourceGroupOf(source: string): SourceGroup {
  const s = source.trim().toLowerCase()
  if (PAPER_SOURCES.has(s)) return 'paper'
  if (s === 'wikinews') return 'wikinews'
  return 'collected'
}

type YieldNums = { articles: number; judged: number; in_band: number; below: number; not_used: number; unjudged: number }
const YIELD_KEYS: readonly (keyof YieldNums)[] = ['articles', 'judged', 'in_band', 'below', 'not_used', 'unjudged']

/** 원천 표를 묶음별로 — 묶음 순서(논문 · 위키뉴스 · 수집) · 묶음 안은 미판정 큰 순 · 묶음 소계. 빈 묶음은 뺀다. */
export function groupYieldRows<R extends { source: string } & { [K in keyof YieldNums]: number | null }>(
  rows: readonly R[],
): { group: SourceGroup; subtotal: YieldNums; rows: R[] }[] {
  return SOURCE_GROUPS.map((group) => {
    const rs = rows.filter((r) => sourceGroupOf(r.source) === group).sort((a, b) => num(b.unjudged) - num(a.unjudged))
    const subtotal = Object.fromEntries(YIELD_KEYS.map((k) => [k, rs.reduce((n, r) => n + num(r[k]), 0)])) as YieldNums
    return { group, subtotal, rows: rs }
  }).filter((g) => g.rows.length > 0)
}

/** 모자람 나눔 — 읽어서(read) · 써서(write) · 함께 씀(neighbor) 칸의 max(0, 필요 − 보유) 합. */
export function shortByVerdict(cells: Iterable<{ verdict: string; needed: number; have: number }>): { read: number; write: number; neighbor: number } {
  const out = { read: 0, write: 0, neighbor: 0 }
  for (const r of Array.from(cells)) {
    if (r.verdict === 'read' || r.verdict === 'write' || r.verdict === 'neighbor') out[r.verdict] += Math.max(0, r.needed - r.have)
  }
  return out
}
