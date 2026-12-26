// apps/web/src/lib/csat/imprint/board.ts
//
// **각인판 모델**(seq 12 A4 · CSAT_LEARNER_TASK_12_IMPRINT §2 A4) — 순수 함수만. 시계는 주입한다(`now` ms).
//   칸 하나 = 원장 유형 하나. 막대 세 칸은 새로 세지 않고 있는 기록에서 읽는다:
//     ① 한 줄을 채움 = 「가져갈 한 줄」 장면이 남긴 기준(`Formula.cases` 가 있는 줄 · `Takeaway.tsx` save) 또는 각인 기록이 있음
//     ② 전이 문항을 혼자 맞게 씀 = 서버 판단 기록(`item-answer` 첫 독립 시도) 중 phase transfer · 맞음 — `transferCorrectTypes`
//     ③ 며칠 뒤 다시 떠올림 = 각인 기록 `imprint[type].fills ≥ 1`
//   간격은 1 · 3 · 7 · 21일(`recheck/due.ts` 는 문항 시도 기준이라 한 줄 기록에는 맞지 않는다 · ts-fsrs 안 씀).
//   다시 떠올리기는 숙달로 세지 않는다 — 각인 기록은 판의 막대 ③ 과 차례만 움직인다.
import type { DissectionRecord } from '../dissect'
import { IMPRINT_ROOTS, type RootId } from './roots'

const DAY = 86_400_000

/** 다시 떠올리기 간격(일) — [첫 채움 뒤, 1회 뒤, 2회 뒤, 3회 이상 뒤] */
export const RECALL_DAYS = [1, 3, 7, 21] as const

/** 각인 기록 한 유형 — `fills` 다시 떠올린 횟수 · `lastAt` 마지막으로 고친 때 · `due` 다음 차례(ISO) */
export interface ImprintEntry {
  fills: number
  lastAt: string
  due: string
}
export type ImprintMap = Record<string, ImprintEntry>

const iso = (ms: number) => new Date(ms).toISOString()
const ms = (s: string) => Date.parse(s)

/** 모양 검사 — 서버 state 경로와 병합이 쓴다(원문 · 한 줄 글자가 실릴 자리 없음) */
export function isImprintEntry(v: unknown): v is ImprintEntry {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return false
  const e = v as Record<string, unknown>
  return (
    typeof e.fills === 'number' && Number.isInteger(e.fills) && e.fills >= 0 && e.fills <= 10_000 &&
    typeof e.lastAt === 'string' && e.lastAt.length <= 40 && Number.isFinite(ms(e.lastAt)) &&
    typeof e.due === 'string' && e.due.length <= 40 && Number.isFinite(ms(e.due))
  )
}

const TYPE_KEY = /^[A-Z][A-Z0-9-]{0,23}$/

export function isImprintMap(v: unknown): v is ImprintMap {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return false
  const entries = Object.entries(v as Record<string, unknown>)
  return entries.length <= 64 && entries.every(([k, e]) => TYPE_KEY.test(k) && isImprintEntry(e))
}

/** ① 한 줄을 채운 유형 — 「가져갈 한 줄」이 남긴 기준(사례 `cases` 가 붙은 줄)의 유형 */
export function filledTypes(record: Pick<DissectionRecord, 'formulas' | 'imprint'>): Set<string> {
  const out = new Set<string>()
  for (const f of record.formulas) if (f.type && f.cases && Object.keys(f.cases).length > 0) out.add(f.type)
  for (const t of Object.keys(record.imprint ?? {})) out.add(t)
  return out
}

/** ② 전이 문항을 독립 첫 시도에 맞힌 유형 — `loadItemAnswers` 결과(이미 첫 독립 시도만)에서 */
export function transferCorrectTypes(answers: readonly { itemRef: string; phase: string; isCorrect: boolean }[], typeOf: (itemRef: string) => string | null | undefined): string[] {
  const out = new Set<string>()
  for (const a of answers) {
    if (a.phase !== 'transfer' || !a.isCorrect) continue
    const t = typeOf(a.itemRef)
    if (t) out.add(t)
  }
  return [...out].sort()
}

/** 다음 차례 — 떠올린 횟수 `fills` 뒤의 간격 */
export function nextDue(fills: number, at: number): string {
  return iso(at + RECALL_DAYS[Math.min(Math.max(fills, 0), RECALL_DAYS.length - 1)] * DAY)
}

/**
 * 채웠지만 각인 기록이 없는 유형에 첫 차례를 잡는다(채운 시각이 기록에 없어 처음 본 때를 기준으로 1일 뒤).
 * 바꿀 것이 없으면 같은 객체를 돌려준다(`updateDissectionRecord` 가 저장하지 않는다).
 */
export function seedImprint(record: DissectionRecord, now: number): DissectionRecord {
  const imprint = record.imprint ?? {}
  const missing = [...filledTypes(record)].filter((t) => !imprint[t])
  if (!missing.length) return record
  const next: ImprintMap = { ...imprint }
  for (const t of missing) next[t] = { fills: 0, lastAt: iso(now), due: nextDue(0, now) }
  return { ...record, imprint: next, updatedAt: now }
}

/** 다시 떠올리기 성공 — 횟수 하나 · 다음 차례는 더 멀리 */
export function recordRecall(record: DissectionRecord, typeId: string, now: number): DissectionRecord {
  const prev = record.imprint?.[typeId]
  const fills = (prev?.fills ?? 0) + 1
  return { ...record, imprint: { ...(record.imprint ?? {}), [typeId]: { fills, lastAt: iso(now), due: nextDue(fills, now) } }, updatedAt: now }
}

/** 병합 — 유형마다 횟수는 큰 쪽, lastAt 은 늦은 쪽, due 는 그 늦은 쪽의 것(같으면 횟수가 큰 쪽) */
export function mergeImprint(a: ImprintMap | undefined, b: ImprintMap | undefined): ImprintMap {
  const out: ImprintMap = {}
  for (const src of [a ?? {}, b ?? {}]) {
    for (const [t, e] of Object.entries(src)) {
      if (!isImprintEntry(e)) continue
      const p = out[t]
      if (!p) {
        out[t] = { ...e }
        continue
      }
      const later = ms(e.lastAt) > ms(p.lastAt) || (ms(e.lastAt) === ms(p.lastAt) && e.fills > p.fills) ? e : p
      out[t] = { fills: Math.max(p.fills, e.fills), lastAt: later.lastAt, due: later.due }
    }
  }
  return out
}

export function sameImprint(a: ImprintMap | undefined, b: ImprintMap | undefined): boolean {
  const x = a ?? {}, y = b ?? {}
  const keys = Object.keys(x)
  return keys.length === Object.keys(y).length && keys.every((k) => y[k] && x[k].fills === y[k].fills && x[k].lastAt === y[k].lastAt && x[k].due === y[k].due)
}

export type RecallForm = 'line' | 'lure' | 'step'
const FORMS: readonly RecallForm[] = ['line', 'lure', 'step']

/**
 * 몇 번째 떠올리기의 형태 — 1회차 한 줄 채우기 · 2회차 오답 갈래 고르기 · 3회차 새 문항 첫 걸음. 자료가 없는 형태는 한 줄 채우기.
 * `fills` = 지금까지 떠올린 횟수(이번이 fills+1 회차).
 */
export function recallFormFor(fills: number, available: Partial<Record<RecallForm, boolean>> = {}): RecallForm {
  const want = FORMS[Math.max(fills, 0) % FORMS.length]
  return want === 'line' || available[want] ? want : 'line'
}

export interface BoardCell {
  typeId: string
  root: RootId
  /** 막대 세 칸 — ① 채움 ② 전이 혼자 맞힘 ③ 다시 떠올림 */
  seg: [boolean, boolean, boolean]
  /** 찬 칸 수(0~3) */
  state: 0 | 1 | 2 | 3
  /** 만난 적이 있나 — 없으면 점선 */
  met: boolean
  /** 오늘 떠올릴 차례 */
  due: boolean
  entry: ImprintEntry | null
}

export interface BoardColumn {
  root: RootId
  name: string
  cells: BoardCell[]
}

/**
 * 판 전체 — 뿌리 차례 · 유형 차례는 원장(`IMPRINT_ROOTS`) 그대로.
 * `recallable` = 한 줄에 빈 곳 재료가 있는 유형(없으면 떠올리기를 열 수 없어 차례로 세지 않는다). 모르면 생략.
 */
export function boardOf(record: Pick<DissectionRecord, 'formulas' | 'imprint'>, transfer: readonly string[], now: number, recallable?: readonly string[]): BoardColumn[] {
  const filled = filledTypes(record)
  const tr = new Set(transfer)
  const can = recallable ? new Set(recallable) : null
  return IMPRINT_ROOTS.map((r) => ({
    root: r.id,
    name: r.name,
    cells: r.types.map((typeId) => {
      const entry = record.imprint?.[typeId] ?? null
      const seg: [boolean, boolean, boolean] = [filled.has(typeId), tr.has(typeId), (entry?.fills ?? 0) >= 1]
      const state = seg.filter(Boolean).length as BoardCell['state']
      const due = seg[0] && entry !== null && ms(entry.due) <= now && (can === null || can.has(typeId))
      return { typeId, root: r.id, seg, state, met: state > 0, due, entry }
    }),
  }))
}

export function dueCells(board: readonly BoardColumn[]): BoardCell[] {
  return board.flatMap((c) => c.cells.filter((x) => x.due))
}
