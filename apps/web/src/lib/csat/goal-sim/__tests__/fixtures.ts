// apps/web/src/lib/csat/goal-sim/__tests__/fixtures.ts
//
// 테스트용 합성 회차 — 실제 통계가 아니다(서버 전용 수치를 테스트에 넣지 않는다). 45문항 · 100점(듣기 17문항 37점 · 독해 28문항 63점).
// 난도 b 는 단계마다 정한 값에 회차 번호로 작게 흔든 것이다.

import type { Level, TaskId } from '@/lib/csat/map/v5/definition'

import type { SimExam, SimItem } from '../model'

const READ: TaskId[] = ['R5', 'E2', 'R1', 'R6', 'R3', 'R2', 'V2', 'S2', 'R4']
const LISTEN: TaskId[] = ['L1', 'L2', 'L3']
const B_OF: Record<Level, number> = { 1: -1.6, 2: -0.6, 3: 0.2, 4: 0.9 }

export function fakeExam(id: string, hakLump: boolean, k: number): SimExam {
  const items: SimItem[] = []
  for (let no = 1; no <= 45; no++) {
    const listening = no <= 17
    const points = listening ? (no > 14 ? 3 : 2) : no - 17 > 21 ? 3 : 2
    const level = (listening ? ((no + k) % 2) + 1 : ((no + k) % 4) + 1) as Level
    const task: TaskId = listening ? (hakLump ? 'L0' : LISTEN[no % 3]) : READ[(no + k) % READ.length]
    items.push({ itemId: `${id}#${no}`, examId: id, no, section: listening ? 'listening' : 'reading', task, level, points, a: 2.4, b: B_OF[level] + ((k * 7 + no) % 5) * 0.05 })
  }
  return { id, label: id, items }
}

export const KICE_IDS = ['2026', 'M2609', 'M2606', '2025', 'M2509', 'M2506', '2024', 'M2409', 'M2406', '2023']
export const G1_IDS = ['H2606G1', 'H2603G1', 'H2511G1', 'H2510G1', 'H2509G1', 'H2506G1', 'H2503G1', 'H2411G1']
export const kiceExams = (): SimExam[] => KICE_IDS.map((id, k) => fakeExam(id, false, k))
export const g1Exams = (): SimExam[] => G1_IDS.map((id, k) => fakeExam(id, true, k))
export const PARAMS = { c: 0.2 }
export const START = '2026-03-02T00:00:00.000Z'
