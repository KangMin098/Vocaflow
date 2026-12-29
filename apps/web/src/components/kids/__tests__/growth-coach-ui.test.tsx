// apps/web/src/components/kids/__tests__/growth-coach-ui.test.tsx
// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { GrowthCelebration, PlayGrowthTree } from '../PlayGrowthTree'
import { GrowthTrend } from '../PlayWeeklyReport'
import type { PlayGrowth } from '@/lib/play-content/growth'

let host: HTMLDivElement, root: Root
beforeEach(() => { host = document.createElement('div'); document.body.append(host); root = createRoot(host); localStorage.clear() })
afterEach(async () => { await act(async () => root.unmount()); host.remove() })

const g = (listen: number, known = 0, days = 0): PlayGrowth => ({
  skills: { listen: { total: listen, today: 0, week: listen }, speak: { total: 0, today: 0, week: 0 }, read: { total: 5, today: 0, week: 5 }, write: { total: 5, today: 0, week: 5 } },
  words: { known, met: known, next: 30, previous: known >= 10 ? 10 : 0 }, listening: { week: null, lastWeek: null }, daysThisWeek: days,
})

describe('growth coaching UI', () => {
  it('celebrates once after a rise, not on first sight', async () => {
    await act(async () => root.render(<GrowthCelebration childId="c1" growth={g(5)} />))
    expect(host.querySelector('.play-growth-party')).toBeNull()
    await act(async () => root.render(<GrowthCelebration childId="c1" growth={g(12, 11)} />))
    expect(host.querySelector('.play-growth-party')!.textContent).toContain('Listen grew: Sprout!')
    expect(host.textContent).toContain('10 words! A golden fruit!')
  })
  it('suggests the smallest branch and shows the weekly goal', async () => {
    await act(async () => root.render(<PlayGrowthTree growth={g(8, 0, 3)} />))
    expect(host.querySelector('.play-growth-suggest')!.getAttribute('data-skill')).toBe('speak')
    expect(host.textContent).toContain('Goal done!')
  })
  it('shows a four-week trend with numbers, not color alone', async () => {
    const weeks = [0, 1, 2, 3].map(i => ({ start: i * 7, skills: { listen: i, speak: 0, read: 2, write: 1 }, listening: i === 3 ? 80 : null }))
    await act(async () => root.render(<GrowthTrend weeks={weeks} />))
    const rows = [...host.querySelectorAll('tbody tr')].map(row => row.textContent)
    expect(rows[0]).toBe('3주 전0021—')
    expect(rows[3]).toBe('이번 주302180%')
  })
})
