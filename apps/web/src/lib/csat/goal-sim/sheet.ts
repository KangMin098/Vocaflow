// apps/web/src/lib/csat/goal-sim/sheet.ts
//
// 합성 응답지 — 가상 학습자가 한 회차를 풀고 학습지도에 넣는 응답지(LearnerRecord) 한 장. 순수 함수 · 씨앗 난수.
// 학습지도의 입력 꼴(cells.ts)을 그대로 따른다: 고1 · 고2 학력평가 듣기는 한 덩어리(lump) · 그 밖은 과제 × 단계.
// 가정: 맞힐 확률 0.4 미만인 문항의 절반은 「찍음」 으로 표시한다(앞선 흐름 시뮬과 같은 값).

import type { LearnerRecord, RecordItem } from '@/lib/csat/map/v5/cells'
import { cellId } from '@/lib/csat/map/v5/definition'
import type { ExamInfo } from '@/lib/csat/map/v5/input-only'

import { itemP, type Ability, type Boost, type Criterion, type ModelParams, type SimExam } from './model'

/** 문자열 씨앗 → 결정적 난수열(FNV-1a 로 씨앗 · mulberry32) */
export function seeded(seed: string): () => number {
  let h = 0x811c9dc5
  for (let i = 0; i < seed.length; i++) { h ^= seed.charCodeAt(i); h = Math.imul(h, 0x01000193) }
  let a = h >>> 0
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32
  }
}

export const GUESS_BELOW = 0.4
export const GUESS_SHARE = 0.5

export interface SheetOut { record: LearnerRecord; total: number }
/** 한 회차를 풀어 응답지를 만든다 — takenAt · enteredAt 은 주입 */
export function makeSheet(exam: SimExam, criterion: Criterion, ab: Ability, boost: Boost, params: ModelParams, rand: () => number, takenAt: string, enteredAt: string = takenAt): SheetOut {
  let total = 0
  const items: RecordItem[] = exam.items.map((it) => {
    const p = itemP(it, ab, boost, params)
    const correct = rand() < p
    if (correct) total += it.points
    const mark = p < GUESS_BELOW && rand() < GUESS_SHARE ? 'guess' : 'none'
    if (it.task === 'L0') return { itemId: it.itemId, task: null, level: null, lump: 'hak_listening', lumpLevel: it.level, correct, mark, seenBefore: false }
    return { itemId: it.itemId, task: it.task, level: it.level, correct, mark, seenBefore: false }
  })
  return { record: { id: `exam:${exam.id}`, track: criterion.track, kind: 'exam', takenAt, enteredAt, marksAsked: true, items }, total }
}

/** 입력할 수 있는 회차 목록(추천의 재료) — 칸별 문항 수. 학력평가 듣기 덩어리는 칸 목록에 넣지 않는다(앱의 load.ts 와 같다) */
export function examCatalog(exams: readonly SimExam[]): ExamInfo[] {
  return exams.map((e) => {
    const cells: Record<string, number> = {}
    for (const it of e.items) if (it.task && it.task !== 'L0' && it.level) { const c = cellId(it.task, it.level); cells[c] = (cells[c] ?? 0) + 1 }
    return { id: e.id, label: e.label, cells }
  })
}
