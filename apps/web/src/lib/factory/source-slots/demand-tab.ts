// apps/web/src/lib/factory/source-slots/demand-tab.ts
//
// admin 「수요」 탭(W1 · SOURCE_DESIGN_demand-first §1-3) — 순수 함수.
//   필요 지문 = 필요 문항(Σ수요원 권 × 판 × 권당 지문 × 유형 몫 ÷ 겹쳐 쓰기) ÷ 길별 통과율 × 여유 계수
//   - 길별 통과율: 주문 결과(admin_source_route_pass_rates)만 쓴다 — 결과 없는 길 · 유형은 「아직 모름」(neededPassRate 어림으로 메우지 않음 · 19:45).
//   - 판(editions): 계획 값이 아직 없어 1 로 둔다(EDITIONS_DEFAULT · 화면에 「판 1(값 없음)」).
//   - 유형 몫: 수요원별 유형 몫 값이 없어 「고르게 나눔」 = 1 ÷ (띠 수 × 유형 수) — demand.ts 와 같은 어림.
//   - 학습지도(map): 권 × 권당 지문 = 그 자리 칸 수 × 2권 × 16(유형 몫 1).
//   - 겹쳐 쓰기: one_open_book = 1(합) · shared = 수요원 가운데 최댓값.
//   - 여유 계수 DEMAND_SLACK(기본 1.2 · 설계 §9 사용자가 정할 값). 자리표 탭의 필요량(demand.ts)에는 곱하지 않는다.
//   계획 미정(권 · 권당 지문 · 유형 하나라도 없음) = null — 0 으로 세지 않는다.

import { cellsForSlot, SLOT_BANDS, SLOT_TYPES, BOOKS_PER_SLOT, ITEMS_PER_BOOK, WRITE_TYPES, type SlotBand, type SlotType } from './definition'
import type { ReuseMode } from './demand'
import type { DemandSource } from './demand-sources'

export const DEMAND_SLACK = 1.2
export const EDITIONS_DEFAULT = 1

export type PlanStatus = 'confirmed' | 'proposed' | 'unset'
export const PLAN_STATUS_LABEL: Record<PlanStatus, string> = { confirmed: '확정', proposed: '제안', unset: '계획 미정' }

export interface DemandTerm {
  /** 권 × 판 × 권당 지문 × 유형 몫(통과율 · 여유 전) · 계획 미정이면 null · 자리 밖이면 0 */
  base: number | null
  /** 사람이 읽는 셈 한 줄 */
  text: string
}

const typesOf = (s: DemandSource): readonly SlotType[] | null =>
  s.types === 'all' ? SLOT_TYPES : s.types && s.types.length > 0 ? s.types : null

const round1 = (v: number) => Math.round(v * 10) / 10

/** 한 수요원의 한 자리 항(통과율 · 여유 계수 전). */
export function demandTerm(source: DemandSource, band: SlotBand, type: SlotType, mix?: Parameters<typeof cellsForSlot>[2]): DemandTerm {
  const types = typesOf(source)
  if (!source.bands.includes(band) || (types && !types.includes(type))) return { base: 0, text: '자리 밖' }
  if (source.kind === 'map') {
    const cells = cellsForSlot(band, type, mix)
    return { base: cells * BOOKS_PER_SLOT * ITEMS_PER_BOOK, text: `칸 ${cells} × ${BOOKS_PER_SLOT}권 × ${ITEMS_PER_BOOK}지문` }
  }
  if (source.books == null || source.passagesPerBook == null || !types) {
    const miss = [source.books == null && '권', source.passagesPerBook == null && '권당 지문', !types && '유형'].filter(Boolean).join(' · ')
    return { base: null, text: `계획 미정(${miss})` }
  }
  const slots = source.bands.length * types.length
  return {
    base: (source.books * EDITIONS_DEFAULT * source.passagesPerBook) / slots,
    text: `${source.books}권 × 판 ${EDITIONS_DEFAULT} × ${source.passagesPerBook}지문 × 1/${slots}(고르게 나눔)`,
  }
}

/** 길별 통과율 한 줄(RPC admin_source_route_pass_rates · 주문 결과 표). 표본 20 미만은 rough(「어림」). */
export interface RoutePassRow { route: string; item_type: string; inserted: number | null; passed: number | null; pass_rate: number | string | null; rough: boolean | null }
/** 조달 길 고르는 차례(설계 §4-2): 만들어 쓰는 · 구조 유형은 P4 먼저 · 그 밖은 P1 → P2 → P3 → P5 → P4 가운데 결과가 있는 첫 길.
 *  구조 유형도 P4 결과가 없고 다른 길(예: P2 논문 순서)에 주문 결과 행이 있으면 그 값을 쓴다(23:44 — 실제 결과가 있는데 「아직 모름」으로 두지 않는다 · 셈 줄에 쓴 길이 보인다). */
export const ROUTE_ORDER = ['P1', 'P2', 'P3', 'P5', 'P4'] as const
export const ROUTE_LABEL: Record<string, string> = { P1: 'P1 다시 분류', P2: 'P2 골라 읽기', P3: 'P3 각색', P4: 'P4 집필', P5: 'P5 새 원천', P6: 'P6 허락' }

/** 유형 붙음 한 줄(RPC admin_source_route_typed · 결과 표 note 의 typed=n/m 합) — n = 유형 자리에 실제로 붙은 수 · m = 띠 통과. */
export interface RouteTypedRow { route: string; item_type: string; typed: number | null; typed_of: number | null }
export interface RoutePass { route: string; rate: number; rough: boolean; sample: number; typed?: { n: number; of: number } | null }
/** 그 유형에 쓸 길과 통과율 · 결과가 있는 길이 없으면 null(「아직 모름」 — 숫자를 짓지 않는다). 통과 0 인 길도 그대로 돌려준다. */
export function routePassFor(type: SlotType, rows: readonly RoutePassRow[], typedRows: readonly RouteTypedRow[] = []): RoutePass | null {
  const order: readonly string[] = WRITE_TYPES.has(type) ? ['P4', ...ROUTE_ORDER.filter((r) => r !== 'P4')] : ROUTE_ORDER
  for (const route of order) {
    const r = rows.find((x) => x.route === route && x.item_type === type)
    const inserted = Number(r?.inserted ?? 0)
    if (!r || !(inserted > 0) || r.pass_rate == null) continue
    const t = typedRows.find((x) => x.route === route && x.item_type === type)
    const typed = t && t.typed != null && t.typed_of != null ? { n: Number(t.typed), of: Number(t.typed_of) } : null
    return { route, rate: Number(r.pass_rate), rough: r.rough ?? inserted < 20, sample: inserted, ...(typed ? { typed } : {}) }
  }
  return null
}

export interface DemandCell {
  band: SlotBand
  type: SlotType
  terms: { id: string; term: DemandTerm }[]
  /** 필요 문항: Σ(또는 shared 면 최댓값) 항 · 계획 미정 항은 빼고 */
  sum: number
  /** 쓴 길 · 통과율 · 표본 · 어림 — 결과 없으면 null */
  pass: RoutePass | null
  /** 필요 지문(올림) = sum ÷ 길 통과율 × 여유 · sum 0 이면 0 · 통과율을 모르거나 0 이면 null */
  needed: number | null
  /** 계획 미정이라 셈에서 빠진 수요원 */
  unset: string[]
  formula: string
}

/** 수요원 × 띠 × 유형 격자의 한 자리 — 계산식을 화면에 그대로(어느 길 통과율인지 함께). */
export function demandCell(
  sources: readonly DemandSource[], band: SlotBand, type: SlotType,
  opts: { reuse?: ReuseMode; slack?: number; mix?: Parameters<typeof cellsForSlot>[2]; routes?: readonly RoutePassRow[]; typed?: readonly RouteTypedRow[] } = {},
): DemandCell {
  const reuse = opts.reuse ?? 'one_open_book'
  const slack = opts.slack ?? DEMAND_SLACK
  const terms = sources.map((s) => ({ id: s.id, term: demandTerm(s, band, type, opts.mix) }))
  const known = terms.map((t) => t.term.base).filter((v): v is number => v != null)
  const sum = reuse === 'shared' ? Math.max(0, ...known) : known.reduce((a, b) => a + b, 0)
  const unset = terms.filter((t) => t.term.base == null).map((t) => t.id)
  const p = routePassFor(type, opts.routes ?? [], opts.typed ?? [])
  const head = `필요 문항 ${reuse === 'shared' ? 'max' : 'Σ'} ${round1(sum)}`
  if (sum <= 0) return { band, type, terms, sum, pass: p, needed: 0, unset, formula: '필요 없음' }
  if (!p) {
    const want = WRITE_TYPES.has(type) ? 'P4 · P1 · P2 · P3 · P5' : 'P1 · P2 · P3 · P5 · P4'
    return { band, type, terms, sum, pass: null, needed: null, unset, formula: `${head} ÷ 길 통과율 아직 모름(${want} 결과 없음) — 필요 지문 셈 못 함` }
  }
  const rateText = `${ROUTE_LABEL[p.route] ?? p.route} 통과율 ${Math.round(p.rate * 100)}%(표본 ${p.sample}${p.rough ? ' · 어림' : ''}${p.typed ? ` · 유형 붙음 ${p.typed.n}/${p.typed.of}` : ''})`
  if (p.rate <= 0) return { band, type, terms, sum, pass: p, needed: null, unset, formula: `${head} ÷ ${rateText} — 통과 0, 이 길로는 셈 못 함` }
  const needed = Math.ceil((sum / p.rate) * slack)
  return { band, type, terms, sum, pass: p, needed, unset, formula: `${head} ÷ ${rateText} × 여유 ${slack} = ${needed.toLocaleString()}` }
}

/** 격자 전체(띠 × 유형) + 합(셈된 자리만) · 통과율을 몰라 못 센 자리 수. */
export function demandGrid(sources: readonly DemandSource[], opts: Parameters<typeof demandCell>[3] = {}): { cells: DemandCell[]; total: number; unknown: number } {
  const cells: DemandCell[] = []
  for (const b of SLOT_BANDS) for (const t of SLOT_TYPES) cells.push(demandCell(sources, b, t, opts))
  return { cells, total: cells.reduce((a, c) => a + (c.needed ?? 0), 0), unknown: cells.filter((c) => c.needed == null).length }
}

/** 수요원 상태 — 학습지도는 코드 규칙이라 확정 · DB 계획이 있으면 그 상태 · 없으면 코드 값으로 셈이 되면 확정, 안 되면 미정. */
export function planStatus(source: DemandSource, plan: { status?: string | null } | null | undefined): PlanStatus {
  if (source.kind === 'map') return 'confirmed'
  if (plan) return plan.status === 'proposed' ? 'proposed' : 'confirmed'
  const types = typesOf(source)
  return source.books != null && source.passagesPerBook != null && types ? 'confirmed' : 'unset'
}

/** RPC 가 아직 없는 오류인가(마이그레이션 적용 전) — PostgREST PGRST202 「Could not find the function … in the schema cache」 · Postgres 「function … does not exist」. 덧붙이는 정보(유형 붙음)만 조용히 빼는 데 쓴다 — 권한 · 그 밖의 오류는 그대로 보인다. */
export function isMissingRpc(error: string | null | undefined, fn: string): boolean {
  if (!error || !error.includes(fn)) return false
  return /could not find the function|PGRST202|function .* does not exist/i.test(error)
}
