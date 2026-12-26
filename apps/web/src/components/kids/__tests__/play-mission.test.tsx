// apps/web/src/components/kids/__tests__/play-mission.test.tsx
// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { PlayMission, PlayGuardianMission } from '../PlayMission'
import type { PlayMission as Mission } from '@/app/kids/_data/missions'

const mission = (count: number, todayComplete = false): Mission => ({ available: true, from: '2026-12-07', to: '2026-12-13', asOf: '2026-12-13T03:00:00Z', todayComplete, targetDays: 5, completedDays: Array.from({ length: count }, (_, index) => `2026-12-${String(7 + index).padStart(2, '0')}`) })
let root: Root, host: HTMLDivElement
beforeEach(() => { host = document.createElement('div'); document.body.append(host); root = createRoot(host); Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true }) })
afterEach(() => { act(() => root.unmount()); host.remove() })

describe('Play mission receipts', () => {
  it('shows five footprints with only recorded days filled and no new actions', () => {
    act(() => root.render(<PlayMission mission={mission(2)} />))
    expect(host.querySelectorAll('.play-mission-steps>span')).toHaveLength(5)
    expect(host.querySelectorAll('[data-earned=true]')).toHaveLength(2)
    expect(host.querySelectorAll('button,a')).toHaveLength(0)
    expect(host.querySelector('[role=group]')?.getAttribute('aria-label')).toContain('이번 주 발자국 2일')
    expect(host.querySelector('[role=group]')?.getAttribute('aria-label')).not.toContain('목표')
    expect(host.querySelector('.play-mission-count')?.textContent).toBe('2') // 14차: 「2/5」 같은 남은 수 꼴을 쓰지 않는다
  })
  it('caps pictures at five even after seven recorded days', () => {
    act(() => root.render(<PlayMission mission={mission(7, true)} />))
    expect(host.querySelectorAll('[data-earned=true]')).toHaveLength(5)
    expect(host.querySelector('[data-complete=true]')).not.toBeNull()
    expect(host.querySelector('[role=group]')?.getAttribute('aria-label')).toContain('7일')
  })
  it('does not display an unknown source as an empty goal', () => {
    act(() => root.render(<PlayMission mission={{ available: false }} />))
    expect(host.innerHTML).toBe('')
    act(() => root.render(<PlayGuardianMission mission={{ available: false }} />))
    expect(host.textContent).toContain('확인하지 못했어요')
    expect(host.querySelector('.play-mission-steps')).toBeNull()
  })
  it('replaces the previous child receipt without keeping filled footprints', () => {
    act(() => root.render(<PlayMission mission={mission(4, true)} />))
    act(() => root.render(<PlayMission mission={mission(0)} />))
    expect(host.querySelectorAll('[data-earned=true]')).toHaveLength(0)
    expect(host.querySelector('[data-complete=true]')).toBeNull()
  })
  it('explains participation, skipped days and the separate reward contract to parents', () => {
    act(() => root.render(<PlayGuardianMission mission={mission(2)} />))
    expect(host.textContent).toContain('쉰 날의 분량은 쌓이지 않아요')
    expect(host.textContent).toContain('숙달로 세지 않아요')
    expect(host.textContent).toContain('별을 더 주거나')
    // 14차: 보호자 글에 목표·남은 수가 없다 — 지금까지 채운 발자국 날만
    expect(host.textContent).toContain('이번 주 발자국 2일')
    expect(host.textContent).not.toMatch(/목표|\d+\/\d+|번 더|남은/)
  })
})
