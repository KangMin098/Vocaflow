// apps/web/src/components/kids/__tests__/graduation-entry.test.tsx
// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { GraduationEntry } from '../PlayGrowthTree'
import type { PlayGrowth } from '@/lib/play-content/growth'

let host: HTMLDivElement, root: Root
beforeEach(() => { host = document.createElement('div'); document.body.append(host); root = createRoot(host) })
afterEach(async () => { await act(async () => root.unmount()); host.remove() })

const stairAt = (stair: number) => ({ stair, ready: false, measured: true, independentCount: 40, nextNeed: null })
const growth = (write: number): PlayGrowth => ({
  skills: { listen: { total: 1, today: 0, week: 0 }, speak: { total: 1, today: 0, week: 0 }, read: { total: 1, today: 0, week: 0 }, write: { total: 1, today: 0, week: 0 } },
  words: { known: 1, met: 1, next: 30, previous: 0 }, listening: { week: null, lastWeek: null }, daysThisWeek: 1,
  stairs: { listen: stairAt(6), speak: stairAt(6), read: stairAt(6), write: stairAt(write) },
} as unknown as PlayGrowth)

describe('졸업 평가 입구', () => {
  it('shows the entry only when all four stairs are 6, without grade names', async () => {
    await act(async () => root.render(<GraduationEntry growth={growth(6)} />))
    const entry = host.querySelector<HTMLAnchorElement>('.play-graduation-entry')
    expect(entry?.getAttribute('href')).toBe('/everyen/play/assessment?kind=graduation')
    expect(entry?.textContent).not.toMatch(/학년|등급|레벨/)
  })
  it('hides the entry when any stair is below 6', async () => {
    await act(async () => root.render(<GraduationEntry growth={growth(5)} />))
    expect(host.querySelector('.play-graduation-entry')).toBeNull()
  })
})
