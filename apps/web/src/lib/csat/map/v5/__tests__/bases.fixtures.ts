// apps/web/src/lib/csat/map/v5/__tests__/bases.fixtures.ts
// 기준별 지도(S12) 테스트의 공용 재료. 시각은 전부 고정 값이다.

import type { LearnerRecord, RecordItem, Track } from '../cells'
import type { ComposeInput } from '../compose'
import { marginCells, parseCell, type Basis, type CellId, type Level, type TaskId } from '../definition'
import type { ExamInfo } from '../input-only'

export const NOW = '2026-11-01T03:00:00.000Z'
export const items = (cell: CellId, right: number, wrong: number, tag = ''): RecordItem[] => {
  const p = parseCell(cell)!
  return [...Array(right).fill(true), ...Array(wrong).fill(false)].map((correct: boolean, i) => ({ itemId: `${tag}${cell}#${20 + i}`, task: p.task as TaskId, level: p.level as Level, correct, mark: 'none', seenBefore: false }))
}
/** 학력평가 듣기 문항 — 과제 대응 없이 한 덩어리 · 단계는 그 회차 통계에서(없으면 null) */
export const listening = (right: number, wrong: number, tag = '', lumpLevel: Level | null = 1): RecordItem[] => [...Array(right).fill(true), ...Array(wrong).fill(false)].map((correct: boolean, i) => ({ itemId: `${tag}L${lumpLevel ?? 'x'}#${i + 1}`, task: null, level: null, lump: 'hak_listening', lumpLevel, correct, mark: 'none', seenBefore: false }))
/** 로더가 하는 것과 같다 — 고1 · 고2 응답지는 reference 로 들어온다(기준별로 다시 가르는 것은 엔진) */
export const rec = (id: string, day: string, track: Track, parts: RecordItem[][]): LearnerRecord => ({ id, kind: track === 'kice3' ? 'exam' : 'reference', track, takenAt: `${day}T03:00:00.000Z`, enteredAt: `${day}T12:00:00.000Z`, marksAsked: true, items: parts.flat() })
export const base = (over: Partial<ComposeInput> = {}): ComposeInput => ({ asOf: NOW, goal: { targetGrade: 3, targetDate: '2026-12-27', weeklyMinutes: 300, versionId: 1 }, records: [], scores: [], choices: [], dailyBasics: false, planAsOf: null, methodHistory: {}, exams: [], takenExamIds: [], done: [], decided: [], ...over })
/** 그 기준 · 그 등급의 여유 판에서 지정한 칸만 빼고 전부 5문항 중 5(v5-canon-1.14 — 안정은 5문항 이상) */
export const sheetOf = (basis: Basis, grade: 1 | 2 | 3 | 4 | 5 | 6, id: string, day: string, weak: [CellId, number, number][]) => {
  const cells = marginCells(grade, basis).filter((c) => !weak.some(([w]) => w === c))
  const reading = cells.filter((c) => !c.startsWith('L0-')).map((c) => items(c, 5, 0, id))
  const listen = basis === 'kice3' ? [] : cells.filter((c) => c.startsWith('L0-')).map((c) => listening(5, 0, id, Number(c.slice(-1)) as Level))
  return rec(id, day, basis, [...reading, ...listen, ...weak.map(([c, r, w]) => (c.startsWith('L0-') ? listening(r, w, `${id}w`, Number(c.slice(-1)) as Level) : items(c, r, w, id)))])
}
export const EXAMS: ExamInfo[] = [
  { id: '2026', label: '2026학년도 수능', cells: { 'R3-D2': 3, 'R2-D2': 2 } },
  { id: 'M2609', label: '2026학년도 9월 모의평가', cells: { 'R3-D2': 2 } },
  { id: 'H2610G3', label: '2025년 10월 고3 학력평가', cells: { 'R3-D2': 1 } },
  { id: 'H2503G1', label: '2025년 3월 고1 학력평가', cells: { 'R3-D2': 2, 'R2-D2': 1 } },
  { id: 'H2506G1', label: '2025년 6월 고1 학력평가', cells: { 'R2-D2': 3 } },
  { id: 'H2609G1', label: '2026년 9월 고1 학력평가', cells: { 'R3-D2': 1 } },
  { id: 'H2603G2', label: '2026년 3월 고2 학력평가', cells: { 'R3-D2': 4 } },
  { id: 'H2611G2', label: '2026년 11월 고2 학력평가', cells: { 'R2-D2': 2 } },
]

/** 고3 · 수능 기준이 S12 앞뒤로 같은지 고정하는 장면들 */
export function kiceScenes(): Record<string, ComposeInput> {
  const e1 = sheetOf('kice3', 3, 'e1', '2026-10-13', [['R3-D2', 1, 3], ['R2-D2', 1, 3]])
  const e2 = sheetOf('kice3', 3, 'e2', '2026-10-20', [['R3-D2', 4, 0], ['V2-D2', 0, 4]])
  // 고3 학력평가 응답지 — 듣기 17문항은 듣기 과제 칸의 문항으로 들어온다(S17 · 로더가 내는 모양). S17 앞에는 한 덩어리(listening(12, 5, 'h3', 2))였다
  const hak3 = rec('h3', '2026-10-25', 'kice3', [items('R3-D2', 2, 2, 'h3'), items('L1-D1', 3, 1, 'h3'), items('L2-D1', 6, 1, 'h3'), items('L2-D2', 1, 1, 'h3'), items('L3-D1', 2, 1, 'h3'), items('L3-D2', 0, 1, 'h3')])
  const g2 = rec('g2a', '2026-09-10', 'g2', [items('R3-D2', 1, 3, 'g2a'), listening(12, 5, 'g2a', 1)])
  const g1 = rec('g1a', '2025-09-10', 'g1', [items('R3-D2', 4, 0, 'g1a')])
  const score = { takenAt: '2026-10-13T03:00:00.000Z', total: 62, grade: 4 as const, source: 'sheet' as const }
  return {
    oneSheet: base({ records: [e1], exams: EXAMS, takenExamIds: ['2026'] }),
    twoSheetsScore: base({ records: [e1, e2], scores: [score], exams: EXAMS, goal: { targetGrade: 2, targetDate: '2027-03-20', weeklyMinutes: 420, versionId: 2 }, dailyBasics: true }),
    mixedTracks: base({ records: [e1, hak3, g2, g1], scores: [score], exams: EXAMS, noLevel: { g2: 3 } }),
    scoreOnly: base({ scores: [score], exams: EXAMS }),
    lowTarget: base({ records: [sheetOf('kice3', 6, 'e6', '2026-10-13', [['R2-D1', 1, 3], ['L3-D1', 2, 2]])], goal: { targetGrade: 6, targetDate: '2026-12-27', weeklyMinutes: 200, versionId: 3 } }),
    planned: base({ records: [e1, e2], planAsOf: '2026-10-15T03:00:00.000Z', asOf: '2026-10-29T03:00:00.000Z', exams: EXAMS }),
  }
}
/** S12 가 더한 것(기준 · 불안정 표시)과 뜻을 바꾼 것(다른 기준의 지도)을 뺀 나머지 — 고3 · 수능 기준에서 그대로여야 하는 것 */
export function kiceCore(view: object): unknown {
  const v = JSON.parse(JSON.stringify(view)) as Record<string, unknown> & { gap?: { steps?: Record<string, unknown>[]; order?: Record<string, unknown>[] } | null }
  delete v.basis; delete v.tracks; delete v.noLevel
  for (const s of v.gap?.steps ?? []) { delete s.unstableOutside; for (const g of (s.toFill as Record<string, unknown>[] | undefined) ?? []) delete g.unstable }
  for (const g of v.gap?.order ?? []) delete g.unstable
  return v
}
