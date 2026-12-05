// @vitest-environment happy-dom
// apps/web/src/components/csat/goal/v2/__tests__/seen.test.tsx
// 05 S7 — 지난번 본 값과 다를 때만 한 번(머리 등급 · 그래프 새 점). 처음 보는 기기 · 지난 길에서는 움직이지 않는다.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { beforeEach, describe, expect, it } from 'vitest'

import { changedSince, GradeTurn, SEEN_GRADE } from '../seen'

beforeEach(() => localStorage.clear())

describe('지난번 본 값', () => {
  it('기억이 없으면 null · 바뀌면 지난 값 · 같으면 null', () => {
    expect(changedSince('k', '4')).toBeNull()
    expect(changedSince('k', '4')).toBeNull()
    expect(changedSince('k', '3')).toBe('4')
    expect(changedSince('k', '3')).toBeNull()
    expect(changedSince('k', null)).toBeNull()
  })
})

describe('머리 등급', () => {
  const draw = (el: JSX.Element) => { const host = document.createElement('div'); document.body.appendChild(host); const root = createRoot(host); act(() => root.render(el)); return { host, done: () => { act(() => root.unmount()); host.remove() } } }
  it('지난번 4등급 → 지금 3등급이면 넘어감 표시 · 낭독 한 줄', () => {
    localStorage.setItem(SEEN_GRADE, '4')
    const r = draw(<GradeTurn grade={3} />)
    const el = r.host.querySelector('[data-testid="head-grade"]')!
    expect(el.getAttribute('data-turned')).toBe('4')
    expect(el.textContent).toContain('지난번 4등급에서 3등급으로 바뀌었어요')
    expect(localStorage.getItem(SEEN_GRADE)).toBe('3')
    r.done()
  })
  it('지난 길을 보는 동안은 기억하지도 움직이지도 않는다', () => {
    localStorage.setItem(SEEN_GRADE, '2')
    const r = draw(<GradeTurn grade={4} off />)
    expect(r.host.querySelector('[data-testid="head-grade"]')!.getAttribute('data-turned')).toBeNull()
    expect(localStorage.getItem(SEEN_GRADE)).toBe('2')
    r.done()
  })
})

describe('걸음은 찼는데 확인이 아직인 자리', () => {
  it('걸음 점이 모두 찼을 때만 흔들림 표식 · 줄이기에서는 움직임 없음(소스)', () => {
    const src = readFileSync(join(__dirname, '..', 'GuideSceneV2.tsx'), 'utf8')
    expect(src).toContain('const waiting = t.dots.length > 0 && t.dots.every((d) => d.filled)')
    const css = readFileSync(join(__dirname, '..', 'guide-scene.module.css'), 'utf8')
    expect(css).toMatch(/prefers-reduced-motion: reduce\)\{\.waiting\{animation:none\}\}/)
  })
})
