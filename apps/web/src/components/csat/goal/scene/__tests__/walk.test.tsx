// apps/web/src/components/csat/goal/scene/__tests__/walk.test.tsx
// 꼭지 완료 → 길에 걸음(10 §4 · 06 §5 묶음 1). 걸음 줄은 교재가 있는 자리에만 · 걸음이 다 차도 자리는 빈 칸 ·
// 확인 줄 끝 점선 빈 네모와 「다음 시험」 · 문항이 모자란 자리는 반투명 + N 개 빈 네모 · 줄 머리 이름과 합계가 겹치지 않는다(R3).
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'

vi.mock('next/navigation', () => ({ usePathname: () => '/csat/goal/lesson/x/y', useRouter: () => ({ push: () => {}, refresh: () => {} }) }))

import { GuideScene } from '../GuideScene'
import { WalkScene } from '../WalkScene'
import { rowHeadWidth, sceneLayout, textWidth, trailOf } from '../layout'
import { shortOf, stepsOf } from '../scene-data'
import type { GuideSceneData, SceneCell } from '../types'
import { walkCaption } from '../../v2/LessonWalkV2'
import { trailSays } from '../../v2/GuideSceneV2'
import { walkDataOf } from '../../BankLessonRunner'

const blank: SceneCell = { id: 'R1-D3', name: '빈칸 · 함축 추론 · 난도 3', gate: true, correct: 0, n: 5, sheets: [{ label: '1차', date: '2026-06-04', marks: [false, false] }, { label: '2차', date: '2026-09-02', marks: [false, false, false] }], book: { kind: 'book', label: '함축 추론 2주', lessons: [] }, steps: { done: 1, total: 8 }, short: 0 }
const noBook: SceneCell = { id: 'R2-D2', name: '연결 · 흐름', correct: 3, n: 7, sheets: [], book: null, steps: null, short: 0 }
const few: SceneCell = { id: 'V2-D2', name: '문맥 의미', correct: 2, n: 2, sheets: [{ label: '1차', date: '2026-06-04', marks: [true, true] }], book: null, steps: null, short: 3 }
const none: SceneCell = { id: 'E2-D1', name: '내용 일치', correct: 0, n: 0, sheets: [], book: null, steps: null, short: 'none' }
const data = (cells: SceneCell[]): GuideSceneData => ({
  score: 78, grade: 3, targetGrade: 2, firstId: cells[0].id,
  road: [...Array.from({ length: 4 }, (_, i) => ({ id: `S${i}`, stable: true })), ...cells.map((c) => ({ id: c.id, stable: false })), ...Array.from({ length: 19 - 4 - cells.length }, (_, i) => ({ id: `X${i}`, stable: false }))],
  missing: cells,
})

describe('걸음 줄 · 확인 줄 끝(길)', () => {
  it('§8 계정: 「빈칸 · 함축 추론 · 난도 3」 걸음 1/8 · 확인 ✗✗✗✗✗ 그대로 · 끝에 점선 빈 네모 하나와 「다음 시험」', () => {
    const l = sceneLayout(data([blank, noBook]), 1068, null, 0)
    const t = l.trails[blank.id]
    expect(t.dots).toHaveLength(8)
    expect(t.dots.filter((d) => d.filled)).toHaveLength(1)
    expect(t.pending).toHaveLength(1)
    expect(t.label?.text).toBe('다음 시험')
    expect(l.marks.filter((m) => m.cell === blank.id).map((m) => m.good)).toEqual([false, false, false, false, false])
    // 빈 네모는 마지막 확인 표시 뒤에 선다
    const lastMark = Math.max(...l.marks.filter((m) => m.cell === blank.id).map((m) => m.x))
    expect(t.pending[0].x).toBeGreaterThan(lastMark)
  })
  it('교재가 없는 자리에는 걸음 줄을 깔지 않는다', () => {
    expect(sceneLayout(data([blank, noBook]), 1068, null, 0).trails[noBook.id].dots).toEqual([])
    expect(stepsOf([])).toBeNull()
    expect(stepsOf([{ done: true }, { done: false }])).toEqual({ done: 1, total: 2 })
  })
  it('걸음이 8/8 이어도 자리는 채운 자리처럼 보이지 않는다(길 칸은 흰 점선 그대로)', () => {
    const full = { ...blank, steps: { done: 8, total: 8 } }
    const html = renderToStaticMarkup(<GuideScene data={data([full])} width={1068} selected={null} p={0} />)
    // 채운 자리는 검은 칸(fill=#151412) — 남은 자리 수만큼 흰 점선 칸이 그대로 있다
    const filledRects = html.match(/<rect[^>]*fill="#151412"[^>]*>/g) ?? []
    expect(filledRects.length).toBe(4)
    expect(html).toMatch(/<rect[^>]*fill="#fff"[^>]*stroke-dasharray="4 3"/)
    expect(html.match(/data-step="done"/g)).toHaveLength(8)
  })
  it('문항이 모자란 자리: 반투명 + 필요한 수만큼 빈 네모 + 「N문제 더 보면 정해져요」 · 0/0 은 「아직 본 문제가 없어요」', () => {
    expect(shortOf(2, 2)).toBe(3)
    expect(shortOf(4, 4)).toBe(1)
    expect(shortOf(1, 1)).toBe(4)
    expect(shortOf(0, 0)).toBe('none')
    expect(shortOf(3, 4)).toBe(0) // 다 맞지 않았으면 그대로(판정 그대로 — 그리기만)
    expect(shortOf(5, 5)).toBe(0)
    const l = sceneLayout(data([blank, few, none]), 1068, null, 0)
    expect(l.trails[few.id]).toMatchObject({ faded: true, label: { text: '3문제 더 보면 정해져요' } })
    expect(l.trails[few.id].pending).toHaveLength(3)
    expect(l.trails[none.id]).toMatchObject({ faded: true, pending: [], label: { text: '아직 본 문제가 없어요' } })
    const html = renderToStaticMarkup(<GuideScene data={data([blank, few, none])} width={1068} selected={null} p={0} />)
    expect(html).toContain(`data-trail="${few.id}" data-faded="true"`)
    expect(trailSays(few)).toBe(' · 3문제 더 보면 정해져요')
    expect(trailSays(blank)).toBe(' · 걸음 1/8')
  })
  it('R3: 19자리 길 · 1440 폭(보드 1068)에서도 줄 머리의 이름과 합계가 겹치지 않는다', () => {
    for (const w of [1068, 900, 700]) {
      const l = sceneLayout(data([blank, noBook]), w, null, 0)
      expect(l.contentRight).toBeGreaterThanOrEqual(rowHeadWidth(blank))
      const nameEnd = textWidth(`${blank.name} ◆`, 17)
      const countStart = l.contentRight - textWidth(`${blank.correct}/${blank.n}`, 17)
      expect(countStart - nameEnd).toBeGreaterThanOrEqual(12)
    }
  })
  it('검수 묶음12 ①: 끈은 지나는 줄 이름 글자의 오른쪽 끝보다 오른쪽에서 내려온다(좁은 폭 · 넓은 폭 · 지난 길)', () => {
    const first: SceneCell = { ...noBook, id: 'R2-D3', name: '연결 · 흐름 · 난도 3', short: 0 }
    const second: SceneCell = { ...blank, id: 'R1-D2', name: '빈칸 · 함축 추론 · 난도 2' }
    const third: SceneCell = { ...few, id: 'V2-D3', name: '문맥 의미 · 난도 3', short: 0 }
    const cells = [first, second, third]
    for (const w of [358, 700, 1068]) {
      const l = sceneLayout(data(cells), w, null, 0)
      cells.forEach((c, i) => {
        const sp = l.strings[c.id]
        expect(sp).toBeTruthy()
        for (let j = 0; j <= i; j++) {
          const o = cells[j]
          const nameEnd = l.rows[o.id].x + textWidth(`${o.name}${o.gate ? ' ◆' : ''}`, j === 0 ? 21 : 17)
          expect(sp.x).toBeGreaterThan(nameEnd)
          if (j < i && l.trails[o.id].label) expect(sp.x).toBeGreaterThan(l.trails[o.id].label!.x + textWidth(l.trails[o.id].label!.text, 13))
        }
        expect(sp.x).toBeLessThanOrEqual(w)
      })
    }
  })
  it('검수 묶음12 ①: 길 띠는 상자 폭 전체(마지막 칸 오른쪽 끝 = 폭)', () => {
    for (const w of [700, 1068]) {
      const l = sceneLayout(data([blank, noBook]), w, null, 0)
      const last = l.road[l.road.length - 1]
      expect(Math.round(last.x + last.w)).toBe(w)
    }
  })
  it('확인 줄 끝과 걸음은 자리 상태를 바꾸지 않는다(trailOf 는 그리기만)', () => {
    const before = JSON.stringify(blank)
    trailOf(blank, { x: 0, y: 0, w: 300, h: 104 })
    expect(JSON.stringify(blank)).toBe(before)
  })
})

describe('꼭지 완료 장면', () => {
  const walk = { cell: blank, steps: { done: 2, total: 8 }, fresh: true }
  it('자막 「걸음 N/M. 확인은 다음 시험에서.」', () => {
    expect(walkCaption({ done: 2, total: 8 })).toBe('걸음 2/8. 확인은 다음 시험에서.')
  })
  it('전(p=0): 걸음 1 · 후(p=1): 걸음 2, 방금 찬 점에 고리 — 움직임을 줄여도 전 · 후가 다르다', () => {
    const before = renderToStaticMarkup(<WalkScene data={walk} p={0} />)
    const after = renderToStaticMarkup(<WalkScene data={walk} p={1} />)
    expect(before.match(/data-step="done"/g)).toHaveLength(1)
    expect(after.match(/data-step="done"/g)).toHaveLength(2)
    expect(before).toContain('data-p="before"')
    expect(after).toContain('data-p="after"')
    expect(after).not.toBe(before)
  })
  it('길 강의 L4 대상 — 걸음 줄 · 확인 줄 표식 · 가리킬 때만 테두리 사각형(움직임 없음)', () => {
    const plain = renderToStaticMarkup(<WalkScene data={walk} p={1} />)
    expect(plain).toContain('data-lecture-target="goal:cell-steps"')
    expect(plain).toContain('data-lecture-target="goal:cell-checks"')
    expect(plain).not.toContain('data-lit=')
    expect(renderToStaticMarkup(<WalkScene data={walk} p={1} lit="steps" />)).toContain('data-lit="steps"')
    expect(renderToStaticMarkup(<WalkScene data={walk} p={1} lit="checks" />)).toContain('data-lit="checks"')
  })
  it('자리 칸은 걸음이 다 차도 빈 칸(점선) · 확인 줄은 그대로 ✗ 다섯 · 끝에 「다음 시험」', () => {
    const html = renderToStaticMarkup(<WalkScene data={{ ...walk, steps: { done: 8, total: 8 } }} p={1} />)
    expect(html).toMatch(/data-walk-cell="open"[^>]*fill="#fff"[^>]*stroke-dasharray="4 3"/)
    expect(html.match(/data-pending="true"/g)).toHaveLength(1)
    expect(html).toContain('다음 시험')
    expect(html.match(/stroke="#9C3A30"/g)?.length).toBe(10) // ✗ 다섯(네모 + 가위표)
  })
  it('walkDataOf: 마친 뒤의 걸음(이번 꼭지 포함) · 이미 마친 꼭지를 다시 풀면 새 걸음 없음 · 목록이 없으면 null', () => {
    const row = (n: number, done: boolean) => ({ lessonId: `L${n}`, unitNo: 1, lessonNo: n, itemType: 'blank', estMinutes: 8, items: 2, done, closed: false }) as never
    const all = [row(1, true), row(2, false), ...Array.from({ length: 6 }, (_, i) => row(i + 3, false))]
    expect(walkDataOf(all, 'L2', blank)).toEqual({ cell: blank, steps: { done: 2, total: 8 }, fresh: true })
    expect(walkDataOf(all, 'L1', null)).toEqual({ cell: null, steps: { done: 1, total: 8 }, fresh: false })
    expect(walkDataOf([], 'L1', null)).toBeNull()
  })
})
