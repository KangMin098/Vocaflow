// @vitest-environment happy-dom
// apps/web/src/components/csat/lecture/__tests__/GuideLecturePlayer.test.tsx
//
// 길 강의 재생기 — 대상이 없으면 단추 없음 · 자동 재생 없음 · 자막 기본 켬(한 줄) · 소리 기본 끔 · 강조는 data-lecture-on ·
// 끝나면 기기에 기억하고 마지막 대상의 단추로 초점.
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@/lib/analytics/client', () => ({ track: vi.fn() }))

import { lectureL3, type L3Values } from '@/lib/csat/lecture/guide-scripts'
import { cueLines, guideHeard, GuideLecturePlayer } from '../GuideLecturePlayer'

const V: L3Values = { stable: 6, missing: 13, cellId: 'c1', cellName: '빈칸 · 난도 3', sheets: 3, n: 5, correct: 0, short: false, points: 4, recentCorrect: null }
const ALL = ['goal:path', 'goal:rows', 'goal:cell:c1', 'goal:points', 'goal:next']

let host: HTMLDivElement
let root: Root
beforeEach(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  localStorage.clear()
  host = document.createElement('div')
  host.innerHTML = '<div data-lecture-target="goal:path goal:rows"></div><button data-lecture-target="goal:cell:c1"></button><div data-lecture-target="goal:points"></div><div data-lecture-target="goal:next"><a href="#x" id="go">풀기</a></div>'
  document.body.appendChild(host)
  const mount = document.createElement('div')
  host.appendChild(mount)
  root = createRoot(mount)
})
afterEach(() => { act(() => root.unmount()); host.remove(); vi.useRealTimers() })

const q = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`)

describe('GuideLecturePlayer', () => {
  it('대상이 하나라도 없으면 단추를 그리지 않는다', () => {
    act(() => root.render(<GuideLecturePlayer lecture={lectureL3(V)} present={ALL.filter((k) => k !== 'goal:points')} testid="l3" />))
    expect(q('l3')).toBeNull()
  })

  it('글자 단추만 — 누르기 전엔 띠도 강조도 없다(자동 재생 없음)', () => {
    act(() => root.render(<GuideLecturePlayer lecture={lectureL3(V)} present={ALL} testid="l3" />))
    expect(q('l3')!.textContent).toContain('왜 이 자리가 먼저예요?')
    expect(q('l3-bar')).toBeNull()
    expect(document.querySelector('[data-lecture-on]')).toBeNull()
  })

  it('누르면 자막 한 줄 · 소리 끔 · 자막 켬 · 첫 대상에 테두리 · 큐 알림 · 끝나면 기억하고 단추로 초점', async () => {
    vi.useFakeTimers()
    const onCue = vi.fn()
    const lec = lectureL3(V)
    act(() => root.render(<GuideLecturePlayer lecture={lec} present={ALL} onCue={onCue} testid="l3" />))
    act(() => { q('l3')!.click() })
    expect(q('l3-caption')!.textContent).toBe(cueLines(lec.cues[0])[0])
    expect(q('l3-sound')!.getAttribute('aria-pressed')).toBe('false')
    expect(q('l3-captions')!.getAttribute('aria-pressed')).toBe('true')
    expect(onCue).toHaveBeenCalledWith(lec.cues[0])
    await act(async () => { vi.advanceTimersByTime(50) })
    expect(document.querySelector('[data-lecture-target="goal:path goal:rows"]')!.getAttribute('data-lecture-on')).toBe('true')
    // 자막 끄기
    act(() => { q('l3-captions')!.click() })
    expect(q('l3-caption')!.textContent).toBe('')
    act(() => { q('l3-captions')!.click() })
    // 끝까지
    for (let i = 0; i < 200 && q('l3-bar')?.dataset.status !== 'ended'; i += 1) await act(async () => { vi.advanceTimersByTime(1000) })
    expect(q('l3-bar')!.dataset.status).toBe('ended')
    expect(guideHeard('L3')).toBe(true)
    expect(document.activeElement?.id).toBe('go')
    expect(document.querySelector('[data-lecture-target="goal:next"]')!.getAttribute('data-lecture-on')).toBe('true')
    // 닫으면 테두리가 걷힌다
    act(() => { q('l3-close')!.click() })
    expect(document.querySelector('[data-lecture-on]')).toBeNull()
    expect(q('l3')!.dataset.heard).toBe('true')
  })
})
