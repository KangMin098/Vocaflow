// apps/web/src/lib/csat/map/v5/preview.ts
//
// 검수용 미리보기 상태(?preview=low|mid|one · 개발 서버에서만) — 새 계정 없이 학습지도 길 탭의 세 상태를 본다.
// 수를 지어내지 않는다: 합성 응답지 몇 장(칸은 실제 표 marginCells · exactCells, 정오는 정해진 규칙)을 실제 계산(composeGoalReach)에 넣어
// 화면 한 벌을 만든다. 저장 · DB 쓰기 없음. 운영 빌드에서는 previewKindOf 가 언제나 null 이다.
import type { LearnerRecord, RecordItem } from './cells'
import { composeGoalReach, type ComposeInput } from './compose'
import { exactCells, gradeOfScore, marginCells, parseCell, type CellId, type Grade } from './definition'

export type PreviewKind = 'low' | 'mid' | 'one'

/** 주소의 preview 값 → 미리보기 종류. 운영(NODE_ENV=production)에서는 언제나 null */
export function previewKindOf(raw: unknown, nodeEnv: string | undefined = process.env.NODE_ENV): PreviewKind | null {
  if (nodeEnv === 'production') return null
  return raw === 'low' || raw === 'mid' || raw === 'one' ? raw : null
}

interface Spec { score: number; target: Grade; sheets: number; marksAsked: boolean
  /** 칸 j · 회차 i · 문항 k 의 정오 · 칸마다의 문항 수 */
  items: (cell: CellId, j: number) => number
  correct: (cell: CellId, j: number, i: number, k: number) => boolean }

/** 세 상태 — low: 9등급 · 목표 1 · 응답지 2회 · 채운 자리 0 · 계획 제안만 / mid: 5등급 · 목표 2 · 채운 자리 몇 개 / one: 응답지 1회 */
function specOf(kind: PreviewKind): Spec {
  if (kind === 'low') return { score: 17, target: 1, sheets: 2, marksAsked: true, items: () => 2, correct: (_c, j, i, k) => (j + i + k) % 5 === 0 }
  if (kind === 'one') return { score: 44, target: 3, sheets: 1, marksAsked: true, items: () => 2, correct: (_c, j, _i, k) => (j + k) % 3 === 0 }
  // mid — 바로 위 등급(4등급) 표의 앞 절반 자리는 회차마다 3문항 모두 맞힘(2회 6문항 → 안정), 나머지는 2문항 중 일부
  const filled = new Set(marginCells(4).slice(0, Math.ceil(marginCells(4).length / 2)))
  return { score: 55, target: 2, sheets: 2, marksAsked: true, items: (c) => (filled.has(c) ? 3 : 2), correct: (c, j, i, k) => filled.has(c) || (j + i + k) % 3 === 0 }
}

/** 미리보기 계산 입력 — asOf 는 화면의 지금 시각(주입). 응답지는 asOf 앞 4주 간격 */
export function previewInput(kind: PreviewKind, asOf: string): ComposeInput {
  const s = specOf(kind)
  const cells = [...new Set([...marginCells(s.target), ...exactCells(s.target)])]
  const day = 86_400_000
  const records: LearnerRecord[] = Array.from({ length: s.sheets }, (_, i) => {
    const takenAt = new Date(Date.parse(asOf) - (s.sheets - i) * 28 * day).toISOString()
    const items: RecordItem[] = cells.flatMap((cell, j) => {
      const p = parseCell(cell)!
      return Array.from({ length: s.items(cell, j) }, (_, k): RecordItem => ({ itemId: `preview-${kind}-${i}-${cell}-${k}`, task: p.task, level: p.level, correct: s.correct(cell, j, i, k), mark: 'none', seenBefore: false }))
    })
    return { id: `preview-${kind}-${i}`, kind: 'exam', takenAt, enteredAt: takenAt, marksAsked: s.marksAsked, items }
  })
  const targetDate = new Date(Date.parse(asOf) + 120 * day).toISOString().slice(0, 10)
  return {
    asOf, basis: 'kice3', goal: { targetGrade: s.target, targetDate, weeklyMinutes: 300, versionId: 0 }, records,
    scores: records.map((r) => ({ takenAt: r.takenAt, total: s.score, grade: gradeOfScore(s.score), source: 'sheet' as const })),
    choices: [], dailyBasics: false, planAsOf: null, methodHistory: {}, exams: [], takenExamIds: [], done: [], decided: [],
  }
}

/** 미리보기 화면 한 벌 — 실제 계산 그대로 */
export function previewView(kind: PreviewKind, asOf: string) {
  const input = previewInput(kind, asOf)
  return { input, view: composeGoalReach(input) }
}
