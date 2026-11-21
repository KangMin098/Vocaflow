// apps/web/src/components/lineart/__tests__/panel-cursor.test.ts
// 패널 줄 고르기 — 문장 따라가기 · 멈춤에 붙들기 · 원어민 성우(문장 없음)에서 직접 넘기기.
import { describe, expect, it } from 'vitest'

import { INITIAL_CURSOR, currentLine, panelCursorReducer, type PanelCursor, type PanelCursorAction } from '../panel-cursor'

const STARTS = [0, 1, 2, 3, 4, 9, 13] // 시드처럼 띄엄띄엄

function run(actions: PanelCursorAction[], from: PanelCursor = INITIAL_CURSOR) {
  return actions.reduce(panelCursorReducer, from)
}

describe('panelCursorReducer', () => {
  it('처음엔 줄 0', () => {
    expect(currentLine(INITIAL_CURSOR, STARTS)).toBe(0)
  })
  it('문장을 따라간다 — 줄 시작 문장 사이의 문장은 앞 줄', () => {
    expect(currentLine(run([{ type: 'sentence', id: 4 }]), STARTS)).toBe(4)
    expect(currentLine(run([{ type: 'sentence', id: 7 }]), STARTS)).toBe(4)
    expect(currentLine(run([{ type: 'sentence', id: 9 }]), STARTS)).toBe(5)
    expect(currentLine(run([{ type: 'sentence', id: 200 }]), STARTS)).toBe(6)
  })
  it('재생이 멈춰 문장이 null 이 돼도 마지막 줄을 붙든다', () => {
    const s = run([{ type: 'sentence', id: 9 }, { type: 'sentence', id: null }])
    expect(currentLine(s, STARTS)).toBe(5)
  })
  it('문장 없이(원어민 성우) ◀ ▶ 로 넘긴다 · 양 끝에서 멈춘다', () => {
    const step = (delta: 1 | -1): PanelCursorAction => ({ type: 'step', delta, lineStarts: STARTS })
    expect(currentLine(run([step(1), step(1)]), STARTS)).toBe(2)
    expect(currentLine(run([step(-1)]), STARTS)).toBe(0)
    expect(currentLine(run(Array.from({ length: 20 }, () => step(1))), STARTS)).toBe(6)
  })
  it('직접 넘긴 뒤 새 문장이 오면 문장을 따른다 · null 은 직접 넘긴 값을 지우지 않는다', () => {
    const step: PanelCursorAction = { type: 'step', delta: 1, lineStarts: STARTS }
    const a = run([{ type: 'sentence', id: 2 }, step, step])
    expect(currentLine(a, STARTS)).toBe(4)
    expect(currentLine(panelCursorReducer(a, { type: 'sentence', id: null }), STARTS)).toBe(4)
    expect(currentLine(panelCursorReducer(a, { type: 'sentence', id: 13 }), STARTS)).toBe(6)
  })
  it('같은 문장이 다시 와도 직접 넘긴 값은 유지', () => {
    const a = run([{ type: 'sentence', id: 2 }, { type: 'step', delta: 1, lineStarts: STARTS }])
    expect(panelCursorReducer(a, { type: 'sentence', id: 2 })).toBe(a)
  })
})
