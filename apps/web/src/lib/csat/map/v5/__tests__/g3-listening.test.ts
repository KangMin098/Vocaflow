// apps/web/src/lib/csat/map/v5/__tests__/g3-listening.test.ts
// 고3 학력평가 응답지의 듣기를 고3 · 수능 지도의 듣기 과제 칸(L1~L3)에 넣는다(S17 · 검토 GRADE_TRACK_REVIEW §10-4 · §10-5 나).
//   · 고3 학평 → 과제 칸 · 고1 · 고2 학평 → 한 덩어리 그대로 · 평가원 → 원래대로
//   · 통계가 없어 단계를 모르는 회차는 세지 않는다(유형 평균으로 대신 붙이지 않는다)
//   · 고3 학평 응답지가 **없는** 계정의 결과는 그대로다 — 고정본(kice3-golden.json)의 다섯 장면이 S17 앞과 글자까지 같다(bases.test.ts 가 견준다 ·
//     다시 만들 때 「mixedTracks 만 바뀐다」 를 확인했다). 있는 계정은 듣기 칸의 개수만 달라진다(아래).

import fs from 'node:fs'
import path from 'node:path'

import { describe, expect, it } from 'vitest'

import { composeGoalReach } from '../compose'
import { g3ListeningCell, hakListeningPlace } from '../input-only'
import { base, items, listening, rec, sheetOf } from './bases.fixtures'

describe('학력평가 듣기를 어디에 놓는가', () => {
  it('고3 학평 = 과제 칸 · 고1 · 고2 학평 = 한 덩어리 · 평가원 = 해당 없음', () => {
    expect(['H2603G3', 'H2510G3', 'H2003G3'].map(hakListeningPlace)).toEqual(['task_cell', 'task_cell', 'task_cell'])
    expect(['H2603G1', 'H2606G2'].map(hakListeningPlace)).toEqual(['lump', 'lump'])
    expect(['2026', 'M2609', '2014A'].map(hakListeningPlace)).toEqual([null, null, null])
  })
  it('칸 = 대응표의 과제 + 그 회차 통계의 단계 — 단계를 모르면(유형 평균뿐이면) 세지 않는다', () => {
    expect(g3ListeningCell({ task: 'L2', level: 2, levelFromTypeMean: false })).toEqual({ task: 'L2', level: 2 })
    // 통계 없는 회차(2020년 3월 고3): 과제는 있지만 단계가 유형 평균에서 온 것 → 칸에 넣지 않는다
    expect(g3ListeningCell({ task: 'L3', level: 1, levelFromTypeMean: true })).toEqual({ task: 'L3', level: null })
    expect(g3ListeningCell({ task: 'L1', level: null, levelFromTypeMean: false })).toEqual({ task: 'L1', level: null })
    // 대응표에 행이 없거나 듣기 과제가 아니면 넣지 않는다
    expect(g3ListeningCell(undefined)).toEqual({ task: null, level: null })
    expect(g3ListeningCell({ task: 'R3', level: 2, levelFromTypeMean: false })).toEqual({ task: null, level: null })
  })
  it('로더: 고3 학평 듣기는 과제 칸으로 · 고1 · 고2 는 한 덩어리로 · 회차별 칸 문항 수와 문항별 설명의 칸도 같은 규칙', () => {
    const src = fs.readFileSync(path.resolve(__dirname, '../load.ts'), 'utf8')
    expect(src).toContain("if (hakListeningPlace(examId) === 'task_cell') return { ...base, ...g3ListeningCell(cell) }")
    expect(src).toContain("return { ...base, task: null, level: null, lump: 'hak_listening' as const")
    expect(src).toContain("if (hakListeningPlace(examId) === 'lump' && Number(id.split('#')[1]) <= 17) continue")
    expect(src).toContain("(hakListeningPlace(examId) === 'lump' || c.levelFromTypeMean)")
  })
})

describe('고3 · 수능 지도에서 달라지는 것 — 듣기 칸의 개수뿐', () => {
  const kice = sheetOf('kice3', 3, 'e1', '2026-10-13', [['R3-D2', 1, 3]])
  const reading = items('R3-D2', 2, 2, 'h3')
  // 같은 고3 학평 응답지 — S17 앞의 모양(듣기 17문항이 한 덩어리)과 뒤의 모양(과제 칸)
  const before = rec('h3', '2026-10-25', 'kice3', [reading, listening(12, 5, 'h3', 1)])
  const after = rec('h3', '2026-10-25', 'kice3', [reading, items('L1-D1', 3, 1, 'h3'), items('L2-D1', 6, 2, 'h3'), items('L3-D1', 3, 2, 'h3')])
  const a = composeGoalReach(base({ records: [kice, before] })), b = composeGoalReach(base({ records: [kice, after] }))
  const listen = (v: typeof a) => Object.fromEntries(Object.entries(v.map.cells).filter(([c]) => c.startsWith('L')).map(([c, s]) => [c, [s.correct, s.n]]))
  const read = (v: typeof a) => Object.fromEntries(Object.entries(v.map.cells).filter(([c]) => !c.startsWith('L')))
  it('앞: 듣기 칸에 들어가지 않고 따로 한 덩어리 · 뒤: 한 덩어리 줄이 없고 L1~L3 칸에 개수가 더해진다', () => {
    expect(a.hakListening).toMatchObject({ n: 17, correct: 12 })
    expect(b.hakListening).toBeNull()
    expect(listen(a)).toEqual({ 'L1-D1': [5, 5], 'L2-D1': [5, 5], 'L2-D2': [5, 5], 'L3-D1': [5, 5], 'L3-D2': [5, 5] })
    expect(listen(b)).toEqual({ 'L1-D1': [8, 9], 'L2-D1': [11, 13], 'L2-D2': [5, 5], 'L3-D1': [8, 10], 'L3-D2': [5, 5] })
  })
  it('독해 칸 · 독해 쪽 채울 칸은 그대로다', () => {
    expect(read(b)).toEqual(read(a))
    expect(b.gap!.order.filter((g) => !g.cell.startsWith('L')).map((g) => g.cell)).toEqual(a.gap!.order.filter((g) => !g.cell.startsWith('L')).map((g) => g.cell))
  })
  it('고3 학평 응답지가 없으면 아무것도 달라지지 않는다 — 엔진의 계산은 건드리지 않았다(로더가 문항을 놓는 자리만 바뀌었다)', () => {
    for (const f of ['cells.ts', 'gap.ts', 'compose.ts', 'plan.ts', 'check.ts']) expect(fs.readFileSync(path.resolve(__dirname, '..', f), 'utf8'), f).not.toMatch(/g3ListeningCell|hakListeningPlace/)
  })
  it('고1 · 고2 기준의 듣기는 한 덩어리 그대로다(L0 칸)', () => {
    const g1 = rec('a1', '2026-10-13', 'g1', [items('R3-D2', 4, 0, 'a1'), listening(3, 1, 'a', 1)])
    const v = composeGoalReach(base({ basis: 'g1', records: [g1] }))
    expect(v.map.cells['L0-D1']).toMatchObject({ n: 4, correct: 3 })
    expect(Object.keys(v.map.cells).filter((c) => /^L[123]-/.test(c))).toEqual([])
  })
})
