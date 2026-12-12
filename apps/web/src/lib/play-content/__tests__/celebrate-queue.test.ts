// apps/web/src/lib/play-content/__tests__/celebrate-queue.test.ts
// @vitest-environment happy-dom
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { configureCelebrations, current, enqueue, finish, resetCelebrations, resetQueue, useCelebrationTurn } from '../celebrate-queue'

let path = '/play'
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

function mountTurn(key: string, priority: number) {
  const result = { current: false }
  function Probe() { result.current = useCelebrationTurn(key, true, priority); return null }
  const root = createRoot(document.createElement('div'))
  act(() => root.render(createElement(Probe)))
  return { result, unmount: () => act(() => root.unmount()) }
}

describe('축하 연출 차례표', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    path = '/play'
    configureCelebrations({
      timers: { setTimeout: (fn, ms) => setTimeout(fn, ms), clearTimeout: h => clearTimeout(h as ReturnType<typeof setTimeout>) },
      readPath: () => path,
    })
    resetQueue()
  })
  afterEach(() => { resetCelebrations(); configureCelebrations(); vi.useRealTimers() })

  it('겹치면 우선순위(진화 → 도장 → 상자) 순서로 하나씩', () => {
    enqueue('box', 3); enqueue('stamps', 2); enqueue('evolve-lumi', 1)
    expect(current()).toBe('evolve-lumi')
    finish('evolve-lumi'); expect(current()).toBe('stamps')
    finish('stamps'); expect(current()).toBe('box')
    finish('box'); expect(current()).toBeNull()
  })
  it('같은 키는 한 번만 줄 선다, 같은 우선순위는 먼저 온 순서', () => {
    enqueue('a', 2); enqueue('b', 2); enqueue('a', 2)
    expect(current()).toBe('a'); finish('a'); expect(current()).toBe('b')
  })
  it('finish 가 오지 않으면 기본 8초 뒤 다음 차례로 넘어간다', () => {
    enqueue('a', 1); enqueue('b', 2)
    vi.advanceTimersByTime(7999); expect(current()).toBe('a')
    vi.advanceTimersByTime(1); expect(current()).toBe('b')
    vi.advanceTimersByTime(8000); expect(current()).toBeNull()
  })
  it('제한 시간은 주입할 수 있고, 제때 끝내면 타이머가 다음 차례를 건드리지 않는다', () => {
    configureCelebrations({ timeoutMs: 100, readPath: () => path })
    enqueue('a', 1); enqueue('b', 2)
    vi.advanceTimersByTime(60); finish('a')
    vi.advanceTimersByTime(60); expect(current()).toBe('b')
    vi.advanceTimersByTime(40); expect(current()).toBeNull()
  })
  it('더 높은 우선순위가 끼어들면 그 차례의 시간을 새로 잰다', () => {
    enqueue('b', 2); vi.advanceTimersByTime(5000)
    enqueue('a', 1); vi.advanceTimersByTime(7999); expect(current()).toBe('a')
    vi.advanceTimersByTime(1); expect(current()).toBe('b')
  })
  it('resetCelebrations 는 차례표를 비우고 타이머를 멈춘다', () => {
    enqueue('a', 1); resetCelebrations(); expect(current()).toBeNull()
    expect(vi.getTimerCount()).toBe(0)
  })
  it('경로가 바뀐 뒤 줄을 서면 이전 화면의 차례는 버린다', () => {
    enqueue('old', 1)
    path = '/play/garden'
    enqueue('new', 3)
    expect(current()).toBe('new')
  })
  it('차례를 쥔 컴포넌트가 사라지면 다음 차례가 시작된다', () => {
    const first = mountTurn('a', 1)
    const second = mountTurn('b', 2)
    expect(first.result.current).toBe(true); expect(second.result.current).toBe(false)
    first.unmount()
    expect(second.result.current).toBe(true)
    second.unmount(); expect(current()).toBeNull()
  })
})
