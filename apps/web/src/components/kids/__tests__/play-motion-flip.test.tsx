// apps/web/src/components/kids/__tests__/play-motion-flip.test.tsx
// @vitest-environment happy-dom
import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { flipSteps, FriendWarp, gestureOf, HeroFlip, WARP_GESTURES } from '../PlayMotionFlip'

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
afterEach(() => { vi.useRealTimers() })
function render(node: React.ReactElement) { const container = document.createElement('div'); document.body.appendChild(container); act(() => { createRoot(container).render(node) }); return { container } }

describe('63차 3 HeroFlip · FriendWarp', () => {
  it('인사는 손 흔들기와 쉬기를 넘기고, 움직임 줄이기는 눈 감기만', () => {
    expect(flipSteps('greet', false).map(s => s[0])).toContain('wave')
    expect(flipSteps('greet', true).map(s => s[0])).toEqual(['idle', 'blink'])
  })
  it('자세 그림을 차례로 넘긴다', () => {
    vi.useFakeTimers()
    const { container } = render(<HeroFlip who="pip" mood="greet" />)
    const slot = () => container.querySelector('[data-slot="hero-flip"]')!.getAttribute('data-pose')
    expect(slot()).toBe('wave')
    act(() => { vi.advanceTimersByTime(430) })
    expect(slot()).toBe('idle')
  })
  it('말벗은 다섯 몸짓 가운데 하나 · 레벨마다 늘 같다 · 줄이기는 휘지 않는다', () => {
    expect(new Set([1, 2, 3, 4, 5].map(gestureOf)).size).toBe(WARP_GESTURES.length)
    expect(gestureOf(6)).toBe(gestureOf(1))
    const { container } = render(<FriendWarp image="/x.webp" name="Pip" gesture="hop" reduced />)
    expect(container.querySelector('img')!.style.animation).toContain('vf-warp-fade')
    expect(container.querySelector('img')!.getAttribute('alt')).toBe('Pip')
  })
})
