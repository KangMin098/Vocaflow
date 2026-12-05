// apps/web/src/components/csat/goal/scene/__tests__/scene.test.ts
import { describe, expect, it } from 'vitest'
import { sceneLayout, sceneHeight, hitBoxes } from '../layout'
import { sentenceOf } from '../../v2/GuideSceneV2'
import type { GuideSceneData } from '../types'

const data: GuideSceneData = {
  score: 62, grade: 4, targetGrade: 2, firstId: 'R3-D2',
  road: [...Array.from({ length: 11 }, (_, i) => ({ id: `S${i}`, stable: true })), { id: 'R3-D2', stable: false }, { id: 'R2-D2', stable: false }, { id: 'V2-D2', stable: false }],
  missing: [
    { id: 'R3-D2', name: '중심 의미', correct: 5, n: 8, sheets: [{ label: '1차', date: '2026-10-13', marks: [true, false, false, false] }, { label: '2차', date: '2026-10-20', marks: [true, true, true, true] }], book: { kind: 'book', label: '주제 · 요지 2주', lessons: [{ unitNo: 1, lessonNo: 1, items: 2, today: true, done: false }, { unitNo: 1, lessonNo: 2, items: 2, today: false, done: false }] } },
    { id: 'R2-D2', name: '연결 · 흐름', correct: 6, n: 9, sheets: [{ label: '1차', date: '2026-10-13', marks: [true, false, false, false] }, { label: '2차', date: '2026-10-20', marks: [true, true, true, true, true] }], book: null },
    { id: 'V2-D2', name: '문맥 의미', correct: 5, n: 9, sheets: [{ label: '1차', date: '2026-10-13', marks: [true, true, true, true, true] }, { label: '2차', date: '2026-10-20', marks: [false, false, false, false] }], book: null },
  ],
}

describe('guide scene layout', () => {
  it('keeps the same marks at every progress (no mark appears or disappears)', () => {
    const keys = (p: number) => sceneLayout(data, 358, 'R3-D2', p).marks.map((m) => `${m.cell}-${m.sheet}-${m.index}`).sort().join()
    const k0 = keys(0)
    for (const p of [0.3, 1, 1.5, 2]) expect(keys(p)).toBe(k0)
    expect(sceneLayout(data, 358, 'R3-D2', 0).marks).toHaveLength(26)
  })
  it('never draws a mark under 20px', () => {
    for (const w of [358, 1068]) for (const p of [0, 0.5, 1, 1.5, 2]) for (const m of sceneLayout(data, w, 'R3-D2', p).marks) expect(m.size).toBeGreaterThanOrEqual(20)
  })
  it('is continuous: a tiny progress change moves marks only a little', () => {
    const a = sceneLayout(data, 358, 'R3-D2', 0.99).marks, b = sceneLayout(data, 358, 'R3-D2', 1.01).marks
    a.forEach((m, i) => { expect(Math.abs(m.x - b[i].x)).toBeLessThan(4); expect(Math.abs(m.y - b[i].y)).toBeLessThan(4) })
  })
  it('uses the full width for the road and a fixed height (no layout jump below)', () => {
    const l = sceneLayout(data, 358, null, 0)
    const last = l.road[l.road.length - 1]
    expect(last.x + last.w).toBeCloseTo(358, 3)
    expect(sceneLayout(data, 358, 'R3-D2', 2).height).toBe(sceneHeight(data, 358, 'R3-D2'))
    // 닫힌 상태는 열린 여유를 미리 잡지 않는다(검수 묶음3 ①)
    expect(l.height).toBeLessThan(sceneLayout(data, 358, 'R3-D2', 2).height)
    expect(l.height).toBe(sceneHeight(data, 358, null))
  })
  it('hit boxes are at least 44px tall', () => {
    for (const p of [0, 1, 2]) for (const h of hitBoxes(sceneLayout(data, 358, p ? 'R3-D2' : null, p), data, p ? 'R3-D2' : null)) expect(h.box.h).toBeGreaterThanOrEqual(44)
  })
})

describe('one sentence per state', () => {
  it('stays short and data driven', () => {
    const all = [sentenceOf(data, null, 0), sentenceOf(data, 'R3-D2', 1), sentenceOf(data, 'R3-D2', 2), sentenceOf(data, 'V2-D2', 1), sentenceOf(data, 'R2-D2', 2)]
    expect(all).toEqual(['목표까지 남은 자리 3개', '최근 회차가 더 채워졌어요', '오늘은 이 꼭지 하나만 해요', '최근 회차에서 줄이 줄었어요', '이 자리에 맞는 교재가 아직 없어요'])
    for (const s of all) expect(s.replace(/\s/g, '').length).toBeLessThanOrEqual(20)
  })
})
