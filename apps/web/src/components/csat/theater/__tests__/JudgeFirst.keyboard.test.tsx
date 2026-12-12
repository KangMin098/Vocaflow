// @vitest-environment happy-dom
// apps/web/src/components/csat/theater/__tests__/JudgeFirst.keyboard.test.tsx
//
// 선지 · 확신 라디오 묶음(실화면 시범 PROCESS_PILOT §8) — 묶음마다 Tab 정지점 1개 · 화살표/Home/End 로 옮기며 고름 · aria-checked · 정답 없음.
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { JudgeFirst } from '../JudgeFirst'

let host: HTMLDivElement | null = null
let root: Root | null = null
afterEach(() => {
  act(() => root?.unmount())
  host?.remove()
  root = null
})
function mount(onSubmit = vi.fn()) {
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
  act(() => root!.render(<JudgeFirst sentences={[40, 80]} pending={false} error={null} onSubmit={onSubmit} onSkip={() => {}} />))
  return onSubmit
}
const q = (id: string) => host!.querySelector<HTMLButtonElement>(`[data-testid="${id}"]`)!
const key = (k: string) => act(() => { document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true })) })
const stops = (g: Element) => [...g.querySelectorAll<HTMLElement>('[role="radio"]')].filter((r) => r.tabIndex === 0)

describe('JudgeFirst 라디오 묶음', () => {
  it('선지 다섯 · 확신 셋이 이름 붙은 radiogroup 둘이고 묶음마다 Tab 정지점은 하나', () => {
    mount()
    const groups = [...host!.querySelectorAll('[role="radiogroup"]')]
    expect(groups).toHaveLength(2)
    expect(groups.every((g) => g.getAttribute('aria-label'))).toBe(true)
    expect(groups[0].querySelectorAll('[role="radio"]')).toHaveLength(5)
    expect(groups[1].querySelectorAll('[role="radio"]')).toHaveLength(3)
    for (const g of groups) expect(stops(g)).toHaveLength(1)
    expect(q('judge-choice-1').tabIndex).toBe(0)
    expect(q('judge-choice-1').getAttribute('aria-checked')).toBe('false')
  })

  it('화살표 아래/위 · Home/End 로 옮기며 고르고, 고른 칸이 정지점이 된다', () => {
    mount()
    q('judge-choice-1').focus()
    key('ArrowDown')
    expect(document.activeElement).toBe(q('judge-choice-2'))
    expect(q('judge-choice-2').getAttribute('aria-checked')).toBe('true')
    expect(q('judge-choice-2').tabIndex).toBe(0)
    expect(q('judge-choice-1').tabIndex).toBe(-1)
    key('End')
    expect(q('judge-choice-5').getAttribute('aria-checked')).toBe('true')
    key('ArrowDown')
    expect(q('judge-choice-1').getAttribute('aria-checked')).toBe('true')
    key('ArrowUp')
    expect(q('judge-choice-5').getAttribute('aria-checked')).toBe('true')
    key('Home')
    expect(document.activeElement).toBe(q('judge-choice-1'))
    expect(host!.querySelectorAll('[aria-checked="true"]')).toHaveLength(1)
  })

  it('확신도 화살표로 고르고, 제출 흐름은 그대로 — 고른 답 · 확신이 실린다', () => {
    const onSubmit = mount()
    q('judge-choice-1').focus()
    key('ArrowDown')
    q('judge-confidence-sure').focus()
    key('ArrowRight')
    expect(q('judge-confidence-unsure').getAttribute('aria-checked')).toBe('true')
    act(() => q('judge-submit').click())
    expect(onSubmit).toHaveBeenCalledTimes(1)
    expect(onSubmit.mock.calls[0][0]).toMatchObject({ choice: 2, confidence: 'unsure' })
  })

  it('첫 시도 전 화면에 정답 표시가 없다', () => {
    const h = renderToStaticMarkup(<JudgeFirst sentences={[40]} pending={false} error={null} onSubmit={() => {}} onSkip={() => {}} />)
    expect(h).not.toMatch(/answer|정답은|isCorrect/)
  })
})
