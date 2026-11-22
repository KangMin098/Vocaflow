// apps/web/src/lib/factory/source-slots/definition.ts
//
// 원천 자리표의 기준(작업 S 0단계 · SOURCE_FINAL_GOAL.md · docs/source-admin/SLOT_RULES.md) — 타입 · 상수 · 순수 함수.
//   자리 = 학년 수준(hak1 · hak2 · top · below) × 공장 문항 유형(bank.ts FACTORY_TYPE 의 키 — 새 이름을 만들지 않는다).
//   필요량 = 그 자리가 받는 칸 수 × 2권 × 16문항 ÷ 그 유형의 K1 통과율(기록이 없으면 50% + 「어림」).
//   보유량 = 원장 띠 안 구간 가운데 아직 쓰지 않은 것(유형 적합 표시가 있으면 그 유형만 · 없으면 전체 + 「유형 미확인」).
//   판정 = enough · read · write · neighbor · out(닫힌 값).

import { FACTORY_TYPE, typeLabel } from '@/lib/csat/map/v5/bank'
import mixData from '@/lib/csat/map/v5/cell-type-mix.data.json'
import type { Basis } from '@/lib/csat/map/v5/definition'

export const SLOT_RULES_REV = 'source-slots-1.0' as const

/** 학년 수준 — 원장 띠(source_ledger_span_band.exam_band)와 같은 이름. below 는 중학/기초 재료로 따로 본다. */
export type SlotBand = 'hak1' | 'hak2' | 'top' | 'below'
export const SLOT_BANDS: readonly SlotBand[] = ['hak1', 'hak2', 'top', 'below']
export const SLOT_BAND_LABEL: Record<SlotBand, string> = { hak1: '고1 학평', hak2: '고2 학평', top: '고3 · 수능', below: '중학 · 기초' }
/** 학습지도 기준(basis) ↔ 띠. below 는 지도 기준이 없다. */
export const BAND_BASIS: Record<SlotBand, Basis | null> = { hak1: 'g1', hak2: 'g2', top: 'kice3', below: null }

/** 판정 값(닫힌 값) */
export type SlotVerdict = 'enough' | 'read' | 'write' | 'neighbor' | 'out'
export const SLOT_VERDICTS: readonly SlotVerdict[] = ['enough', 'read', 'write', 'neighbor', 'out']
export const SLOT_VERDICT_LABEL: Record<SlotVerdict, string> = {
  enough: '충분', read: '읽어서 채움', write: '써서 채움', neighbor: '이웃 품목', out: '대상 밖',
}

/** 원천 정책 값(닫힌 값) */
export type SourcePolicy = 'keep' | 'below_pool' | 'reduce' | 'hold'
export const SOURCE_POLICIES: readonly SourcePolicy[] = ['keep', 'below_pool', 'reduce', 'hold']
export const SOURCE_POLICY_LABEL: Record<SourcePolicy, string> = {
  keep: '유지', below_pool: '중학 · 기초 재료로 따로', reduce: '줄임', hold: '보류(자리가 모자랄 때만)',
}

/** 자리표에 올리는 공장 유형(지칭은 DB 이름 long_reference). 같은 평가원 유형의 옛 이름(order · vocab · grammar · refer)은 뺀다. */
export const SLOT_TYPES = [
  'topic', 'main_point', 'claim', 'title', 'summary', 'blank', 'implication', 'content_match',
  'vocab_choice', 'grammar_choice', 'irrelevant', 'order_choice', 'insert', 'long_reference', 'purpose', 'mood',
] as const
export type SlotType = (typeof SLOT_TYPES)[number]
export const slotTypeLabel = (t: string) => typeLabel(t)

/** 설계 글이 있어야 서는 유형 — 보유가 모자라면 읽기가 아니라 쓰기로 채운다. */
export const WRITE_TYPES: ReadonlySet<SlotType> = new Set<SlotType>(['order_choice', 'insert', 'long_reference', 'purpose', 'mood', 'implication', 'irrelevant'])
/** 아무 설명문으로 서는 유형 — 보유는 띠 안 전체로 센다(as_type 수와 무관). */
export const ANY_PASSAGE_TYPES: ReadonlySet<SlotType> = new Set<SlotType>(['vocab_choice', 'grammar_choice'])
/** 이웃 유형 — 자기 보유가 모자라도 이웃 보유가 넉넉하면 이웃 품목으로 채운다. */
export const NEIGHBOR_TYPES: Readonly<Partial<Record<SlotType, readonly SlotType[]>>> = {
  title: ['topic', 'main_point'], summary: ['topic', 'main_point'], claim: ['main_point'],
}

export const BOOKS_PER_SLOT = 2
export const ITEMS_PER_BOOK = 16
export const DEFAULT_PASS_RATE = 0.5

/** K1 통과율 — admitted ÷ 적재(STATUS_A 기록 · _f/N_SOURCE_SLOTS.md 표 1 · 2026-11-22). 없으면 기본값 + 어림. */
export const K1_PASS: Readonly<Partial<Record<SlotType, { admitted: number; loaded: number; note: string }>>> = {
  topic: { admitted: 21, loaded: 32, note: 'k3fix' },
  main_point: { admitted: 21, loaded: 32, note: 'k3fix' },
  claim: { admitted: 21, loaded: 32, note: 'k3fix' },
  title: { admitted: 21, loaded: 32, note: 'k3fix' },
  summary: { admitted: 6, loaded: 12, note: '고3 첫 통과' },
  blank: { admitted: 22, loaded: 80, note: 'k3fix2' },
  implication: { admitted: 6, loaded: 31, note: 'k3impl3 · g2impl2' },
  content_match: { admitted: 31, loaded: 40, note: 'g1cm · g2cm' },
  vocab_choice: { admitted: 16, loaded: 27, note: 'k3vocab · v2d2' },
  grammar_choice: { admitted: 24, loaded: 36, note: 'k3gram' },
  irrelevant: { admitted: 9, loaded: 12, note: 'irr7' },
  order_choice: { admitted: 3, loaded: 33, note: 'k3ord3 · g2ord2 · k3ord2' },
  insert: { admitted: 2, loaded: 7, note: '첫 통과' },
  long_reference: { admitted: 17, loaded: 19, note: 'k3ref2 · k3ref3' },
}

export interface PassRate { rate: number; estimated: boolean }
export function passRateOf(type: SlotType): PassRate {
  const r = K1_PASS[type]
  if (!r || r.loaded <= 0 || r.admitted <= 0) return { rate: DEFAULT_PASS_RATE, estimated: true }
  return { rate: r.admitted / r.loaded, estimated: false }
}

type Mix = { cells: Record<string, Record<string, Record<string, number>>> }
/** 그 기준에서 그 유형(평가원 id)이 실제 기출로 나온 칸 수 — 학습지도 cell-type-mix 에서 센다. */
export function cellsForSlot(band: SlotBand, type: SlotType, mix: Mix = mixData as Mix): number {
  const basis = BAND_BASIS[band]
  const kiceId = FACTORY_TYPE[type]
  if (!basis || !kiceId) return 0
  const cells = mix.cells[basis] ?? {}
  return Object.values(cells).filter((byType) => (byType[kiceId] ?? 0) > 0).length
}

/** 필요량(글 수) = 칸 수 × 2권 × 16 ÷ 통과율. 칸이 0 이면 0. */
export function neededPassages(cells: number, pass: PassRate): number {
  if (cells <= 0) return 0
  return Math.ceil((cells * BOOKS_PER_SLOT * ITEMS_PER_BOOK) / pass.rate)
}

export interface SlotInput {
  band: SlotBand
  type: SlotType
  cells: number
  /** 띠 안(in · edge) 구간 가운데 그 유형으로 표시된 · 아직 안 쓴 수 */
  typedSpans: number
  /** 띠 안 구간 전체(유형 무관) · 아직 안 쓴 수 */
  allSpans: number
  /** 이웃 유형의 typedSpans 합 */
  neighborSpans?: number
  /** 원장 구간에 유형 적합 표시(fits_types)가 붙어 있는가 — 없으면 as_type 으로 센다 */
  hasFitMarks?: boolean
  /** 필요량을 밖에서 정할 때(수요원 합산) — 판정 규칙은 그대로, needed 만 바꾼다. */
  neededOverride?: number
}
export interface SlotResult {
  band: SlotBand; type: SlotType; cells: number
  passRate: number; passEstimated: boolean
  needed: number; have: number; typeUnconfirmed: boolean
  /** 이웃 유형(NEIGHBOR_TYPES) 보유 합 — 이웃이 없는 유형은 0 */
  neighborHave: number
  verdict: SlotVerdict
}

/** 한 자리의 판정. 규칙 순서는 SLOT_RULES.md §판정과 같다. */
export function judgeSlot(input: SlotInput): SlotResult {
  const pass = passRateOf(input.type)
  const anyPassage = ANY_PASSAGE_TYPES.has(input.type)
  const have = anyPassage ? input.allSpans : input.typedSpans
  const needed = input.neededOverride ?? neededPassages(input.cells, pass)
  const base = {
    band: input.band, type: input.type, cells: input.cells,
    passRate: pass.rate, passEstimated: pass.estimated, needed, have,
    typeUnconfirmed: !anyPassage && !input.hasFitMarks,
    neighborHave: NEIGHBOR_TYPES[input.type] ? input.neighborSpans ?? 0 : 0,
  }
  let verdict: SlotVerdict
  if (input.band === 'below' || input.cells <= 1) verdict = 'out'
  else if (have >= needed) verdict = 'enough'
  else if ((input.neighborSpans ?? 0) + have >= needed && NEIGHBOR_TYPES[input.type]) verdict = 'neighbor'
  else if (WRITE_TYPES.has(input.type) || pass.rate < 0.2) verdict = 'write'
  else verdict = 'read'
  return { ...base, verdict }
}

/** 표 전체 — 띠 × 유형 입력의 칸 수는 cellsForSlot 으로 채운다. */
export function judgeTable(
  spans: ReadonlyArray<{ band: SlotBand; type: SlotType; typedSpans: number; allSpans: number; hasFitMarks?: boolean }>,
  opts: { hasFitMarks?: boolean; mix?: Mix; neededFor?: (band: SlotBand, type: SlotType) => number | undefined } = {},
): SlotResult[] {
  const typed = new Map(spans.map((s) => [`${s.band}:${s.type}`, s.typedSpans]))
  return spans.map((s) => {
    const neighbors = NEIGHBOR_TYPES[s.type] ?? []
    const neighborSpans = neighbors.reduce((n, t) => n + (typed.get(`${s.band}:${t}`) ?? 0), 0)
    return judgeSlot({
      ...s, cells: cellsForSlot(s.band, s.type, opts.mix), neighborSpans, hasFitMarks: s.hasFitMarks ?? opts.hasFitMarks,
      neededOverride: opts.neededFor?.(s.band, s.type),
    })
  })
}

export const isSlotType = (v: unknown): v is SlotType => typeof v === 'string' && (SLOT_TYPES as readonly string[]).includes(v)
export const isSlotBand = (v: unknown): v is SlotBand => typeof v === 'string' && (SLOT_BANDS as readonly string[]).includes(v)
