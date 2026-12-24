// apps/web/src/components/kids/papercut/motion/__tests__/stage-engine.test.ts
// @vitest-environment happy-dom
// 그리기 층 하나(r14) — 전환 동안 미룰 수 있는 일은 전환이 끝난 뒤 한가한 틈에 하나씩 돈다.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

describe('beginTransition · afterTransition', () => {
  beforeEach(() => { vi.resetModules(); vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'performance', 'Date', 'requestIdleCallback', 'cancelIdleCallback'] }); delete window.__pcEngine })
  afterEach(() => { vi.useRealTimers() })

  it('전환이 아니면 곧바로 돈다', async () => {
    const { afterTransition, inTransition } = await import('../stage-engine')
    const fn = vi.fn()
    expect(inTransition()).toBe(false)
    afterTransition(fn)
    expect(fn).toHaveBeenCalledTimes(1)
    expect(window.__pcEngine?.deferred ?? 0).toBe(0)
  })

  it('전환 중이면 끝난 뒤 하나씩 돈다', async () => {
    const { afterTransition, beginTransition, inTransition } = await import('../stage-engine')
    const a = vi.fn(), b = vi.fn()
    beginTransition(1000)
    expect(inTransition()).toBe(true)
    afterTransition(a)
    afterTransition(b)
    expect(window.__pcEngine?.deferred).toBe(2)
    await vi.advanceTimersByTimeAsync(900)
    expect(a).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(200)
    expect(inTransition()).toBe(false)
    await vi.advanceTimersByTimeAsync(50)
    expect(a).toHaveBeenCalledTimes(1)
    expect(b).toHaveBeenCalledTimes(1)
  })

  it('겹치는 전환은 늦은 끝을 따른다', async () => {
    const { afterTransition, beginTransition } = await import('../stage-engine')
    const fn = vi.fn()
    beginTransition(500)
    await vi.advanceTimersByTimeAsync(300)
    beginTransition(1000)
    afterTransition(fn)
    await vi.advanceTimersByTimeAsync(800)
    expect(fn).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(300)
    expect(fn).toHaveBeenCalledTimes(1)
  })
})
