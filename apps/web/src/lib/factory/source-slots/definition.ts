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
  enough: '충분', read: '읽어서 채움', write: '써서 채움', neighbor: '함께 씀', out: '대상 밖',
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
/** 써서 채움 고정 — 보유가 있어도 원장 구간으로는 서지 않는다고 판정된 유형(보유와 무관하게 write).
 *  implication: 유형 적합 표시 시범(FIT_RULES fit-implication-1) admitted 1/14 — 표시 전 19% 보다 오르지 않음(작업 N · 2026-11-22). */
export const WRITE_FIXED: ReadonlySet<SlotType> = new Set<SlotType>(['implication'])
/** 아무 설명문으로 서는 유형 — 보유는 띠 안 전체로 센다(as_type 수와 무관). */
export const ANY_PASSAGE_TYPES: ReadonlySet<SlotType> = new Set<SlotType>(['vocab_choice', 'grammar_choice'])
/** 이웃 유형 — 자기 보유가 모자라도 이웃 보유가 넉넉하면 이웃 품목으로 채운다. */
export const NEIGHBOR_TYPES: Readonly<Partial<Record<SlotType, readonly SlotType[]>>> = {
  title: ['topic', 'main_point'], summary: ['topic', 'main_point'], claim: ['main_point'],
}

export const BOOKS_PER_SLOT = 2
export const ITEMS_PER_BOOK = 16
export const DEFAULT_PASS_RATE = 0.5

/** K1 기록 하나 — admitted ÷ 적재(loaded) · note = 실행 이름. */
export interface K1Record { admitted: number; loaded: number; note: string }
/**
 * K1 통과율을 글 종류 둘로 나눈다(작업 S ④ · 2026-11-22 · 근거 _f/N_SOURCE_SLOTS.md 표 1 · STATUS_A).
 *   general  = 일반 글(원장 구간을 잘라 씀) — read 판정 · 「통과율 < 20% → 써서 채움」 판정에 쓴다.
 *   designed = 설계 글(작업 E 가 유형에 맞춰 쓴 글) — write 칸(설계 글 유형)의 필요량에 쓴다.
 *   나눌 근거가 없는 유형은 전체 값을 general 에 두고 designed 는 null(그 유형의 write 필요량도 general 로).
 */
export const K1_PASS: Readonly<Partial<Record<SlotType, { general: K1Record | null; designed: K1Record | null }>>> = {
  topic: { general: { admitted: 21, loaded: 32, note: 'k3fix' }, designed: null },
  main_point: { general: { admitted: 21, loaded: 32, note: 'k3fix' }, designed: null },
  claim: { general: { admitted: 21, loaded: 32, note: 'k3fix' }, designed: null },
  title: { general: { admitted: 21, loaded: 32, note: 'k3fix' }, designed: null },
  summary: { general: { admitted: 6, loaded: 12, note: '고3 첫 통과' }, designed: null },
  blank: { general: { admitted: 22, loaded: 80, note: 'k3fix2' }, designed: null },
  implication: { general: { admitted: 6, loaded: 31, note: 'k3impl3 · g2impl2' }, designed: null },
  content_match: { general: { admitted: 31, loaded: 40, note: 'g1cm · g2cm' }, designed: null },
  vocab_choice: { general: { admitted: 16, loaded: 27, note: 'k3vocab · v2d2' }, designed: null },
  grammar_choice: { general: { admitted: 24, loaded: 36, note: 'k3gram' }, designed: null },
  irrelevant: { general: { admitted: 9, loaded: 12, note: 'irr7' }, designed: null },
  // 순서: 일반 원장 구간 la-20261121-k3ord 강사 0/18(STATUS_A 94 · 99) · 설계 글(e8) k3ord3 0/12 · g2ord2 3/12 · k3ord2 0/9.
  order_choice: { general: { admitted: 0, loaded: 18, note: 'la-20261121-k3ord(원장 구간)' }, designed: { admitted: 3, loaded: 33, note: 'k3ord3 · g2ord2 · k3ord2(e8 설계 글)' } },
  insert: { general: { admitted: 2, loaded: 7, note: '첫 통과' }, designed: null },
  // 지칭: 원장 이야기 구간 la-20261120-ref 1/5(STATUS_A 321) · 설계 글(E 이야기 글) k3ref2 9/10 · k3ref3 8/9.
  long_reference: { general: { admitted: 1, loaded: 5, note: 'la-20261120-ref(원장 이야기 구간)' }, designed: { admitted: 17, loaded: 19, note: 'k3ref2 · k3ref3(E 이야기 글)' } },
}
/** 표본이 이보다 적으면 「어림」 */
export const MIN_PASS_SAMPLE = 20

export type PassKind = 'general' | 'designed'
export interface PassRate { rate: number; estimated: boolean; sample: number; kind: PassKind }
function rateOf(r: K1Record | null | undefined, kind: PassKind): PassRate {
  if (!r || r.loaded <= 0) return { rate: DEFAULT_PASS_RATE, estimated: true, sample: 0, kind }
  // 통과 0 은 0% 로 두되(셈 불가) 필요량 쪽에서 기본값으로 바꾼다 — 판정(< 20% → 써서 채움)에는 0 그대로.
  return { rate: r.admitted / r.loaded, estimated: r.loaded < MIN_PASS_SAMPLE, sample: r.loaded, kind }
}
/** 글 종류별 통과율. designed 가 없으면 general 로(kind 는 general). */
export function passRateOf(type: SlotType, kind: PassKind = 'general'): PassRate {
  const r = K1_PASS[type]
  if (kind === 'designed' && r?.designed) return rateOf(r.designed, 'designed')
  return rateOf(r?.general, 'general')
}
/** 필요량에 쓰는 통과율 — 설계 글 유형(WRITE_TYPES)은 설계 글 통과율 · 그 밖은 일반 글. 0% 면 기본값 + 어림(나눌 수 없다). */
export function neededPassRate(type: SlotType): PassRate {
  const p = passRateOf(type, WRITE_TYPES.has(type) ? 'designed' : 'general')
  return p.rate > 0 ? p : { ...p, rate: DEFAULT_PASS_RATE, estimated: true }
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
export function neededPassages(cells: number, pass: { rate: number; estimated?: boolean }): number {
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
  /** 필요량에 쓴 통과율의 표본 수 · 글 종류 */
  passSample: number; passKind: PassKind
  needed: number; have: number; typeUnconfirmed: boolean
  /** 이웃 유형(NEIGHBOR_TYPES) 보유 합 — 이웃이 없는 유형은 0 */
  neighborHave: number
  verdict: SlotVerdict
}

/** 한 자리의 판정. 규칙 순서는 SLOT_RULES.md §판정과 같다. */
export function judgeSlot(input: SlotInput): SlotResult {
  const pass = neededPassRate(input.type)
  const general = passRateOf(input.type, 'general')
  const anyPassage = ANY_PASSAGE_TYPES.has(input.type)
  const have = anyPassage ? input.allSpans : input.typedSpans
  const needed = input.neededOverride ?? neededPassages(input.cells, pass)
  const base = {
    band: input.band, type: input.type, cells: input.cells,
    passRate: pass.rate, passEstimated: pass.estimated, passSample: pass.sample, passKind: pass.kind, needed, have,
    typeUnconfirmed: !anyPassage && !input.hasFitMarks,
    neighborHave: NEIGHBOR_TYPES[input.type] ? input.neighborSpans ?? 0 : 0,
  }
  let verdict: SlotVerdict
  if (input.band === 'below' || input.cells <= 1) verdict = 'out'
  else if (WRITE_FIXED.has(input.type)) verdict = 'write'
  else if (have >= needed) verdict = 'enough'
  else if ((input.neighborSpans ?? 0) + have >= needed && NEIGHBOR_TYPES[input.type]) verdict = 'neighbor'
  else if (WRITE_TYPES.has(input.type) || general.rate < 0.2) verdict = 'write'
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
