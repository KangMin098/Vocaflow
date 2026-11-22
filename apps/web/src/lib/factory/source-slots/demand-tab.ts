// apps/web/src/lib/factory/source-slots/demand-tab.ts
//
// admin 「수요」 탭(W1 · SOURCE_DESIGN_demand-first §1-3) — 순수 함수.
//   필요 지문 = Σ수요원 (권 × 판 × 권당 지문 × 유형 몫) ÷ 겹쳐 쓰기 ÷ 통과율 × 여유 계수
//   - 판(editions): 계획 값이 아직 없어 1 로 둔다(EDITIONS_DEFAULT · 화면에 「판 1(값 없음)」).
//   - 유형 몫: 수요원별 유형 몫 값이 없어 「고르게 나눔」 = 1 ÷ (띠 수 × 유형 수) — demand.ts 와 같은 어림.
//   - 학습지도(map): 권 × 권당 지문 = 그 자리 칸 수 × 2권 × 16(유형 몫 1).
//   - 겹쳐 쓰기: one_open_book = 1(합) · shared = 수요원 가운데 최댓값.
//   - 여유 계수 DEMAND_SLACK(기본 1.2 · 설계 §9 사용자가 정할 값). 자리표 탭의 필요량(demand.ts)에는 곱하지 않는다.
//   계획 미정(권 · 권당 지문 · 유형 하나라도 없음) = null — 0 으로 세지 않는다.

import { cellsForSlot, neededPassRate, SLOT_BANDS, SLOT_TYPES, BOOKS_PER_SLOT, ITEMS_PER_BOOK, type SlotBand, type SlotType } from './definition'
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

export interface DemandCell {
  band: SlotBand
  type: SlotType
  terms: { id: string; term: DemandTerm }[]
  /** Σ(또는 shared 면 최댓값) 항 · 계획 미정 항은 빼고 */
  sum: number
  /** 통과율 · 그 표본 · 어림 여부 */
  pass: { rate: number; estimated: boolean; sample: number }
  /** 필요 지문(올림) = sum ÷ 통과율 × 여유 · sum 0 이면 0 */
  needed: number
  /** 계획 미정이라 셈에서 빠진 수요원 */
  unset: string[]
  formula: string
}

/** 수요원 × 띠 × 유형 격자의 한 자리 — 계산식을 화면에 그대로. */
export function demandCell(
  sources: readonly DemandSource[], band: SlotBand, type: SlotType,
  opts: { reuse?: ReuseMode; slack?: number; mix?: Parameters<typeof cellsForSlot>[2] } = {},
): DemandCell {
  const reuse = opts.reuse ?? 'one_open_book'
  const slack = opts.slack ?? DEMAND_SLACK
  const terms = sources.map((s) => ({ id: s.id, term: demandTerm(s, band, type, opts.mix) }))
  const known = terms.map((t) => t.term.base).filter((v): v is number => v != null)
  const sum = reuse === 'shared' ? Math.max(0, ...known) : known.reduce((a, b) => a + b, 0)
  const p = neededPassRate(type)
  const needed = sum > 0 ? Math.ceil((sum / p.rate) * slack) : 0
  const unset = terms.filter((t) => t.term.base == null).map((t) => t.id)
  const head = reuse === 'shared' ? `max(${round1(sum)})` : `Σ ${round1(sum)}`
  const formula = sum > 0
    ? `${head} ÷ 겹쳐 쓰기 1 ÷ 통과율 ${Math.round(p.rate * 100)}%${p.estimated ? '(어림)' : ''} × 여유 ${slack} = ${needed.toLocaleString()}`
    : '필요 없음'
  return { band, type, terms, sum, pass: { rate: p.rate, estimated: p.estimated, sample: p.sample }, needed, unset, formula }
}

/** 격자 전체(띠 × 유형) + 합. */
export function demandGrid(sources: readonly DemandSource[], opts: Parameters<typeof demandCell>[3] = {}): { cells: DemandCell[]; total: number } {
  const cells: DemandCell[] = []
  for (const b of SLOT_BANDS) for (const t of SLOT_TYPES) cells.push(demandCell(sources, b, t, opts))
  return { cells, total: cells.reduce((a, c) => a + c.needed, 0) }
}

/** 수요원 상태 — 학습지도는 코드 규칙이라 확정 · DB 계획이 있으면 그 상태 · 없으면 코드 값으로 셈이 되면 확정, 안 되면 미정. */
export function planStatus(source: DemandSource, plan: { status?: string | null } | null | undefined): PlanStatus {
  if (source.kind === 'map') return 'confirmed'
  if (plan) return plan.status === 'proposed' ? 'proposed' : 'confirmed'
  const types = typesOf(source)
  return source.books != null && source.passagesPerBook != null && types ? 'confirmed' : 'unset'
}
