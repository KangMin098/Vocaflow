// apps/web/src/components/kids/__tests__/guardian-self-week.test.tsx
// @vitest-environment happy-dom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, describe, expect, it } from 'vitest'
import { independentWeekGain, type GrowthReceipt } from '@/lib/play-content/growth'
import { SelfWeekLine } from '../KidsGuardian'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
const now = new Date('2026-12-15T03:00:00Z')
const day = 24 * 60 * 60 * 1000
const listen = (daysAgo: number): GrowthReceipt => ({ kind: 'listen', correct: true, assisted: false, at: new Date(now.getTime() - daysAgo * day), independent: true, unseen: true, stair: 1 })
let host: HTMLDivElement | null = null
afterEach(() => { host?.remove(); host = null })

describe('guardian weekly self change', () => {
  it('counts only independent evidence from the last 7 days', () => {
    const gain = independentWeekGain([listen(10), listen(3), listen(1), { ...listen(2), independent: false }], undefined, now)
    expect(gain.read + gain.speak + gain.write).toBe(0)
    expect(gain.listen).toBe(2)
  })
  it('shows grown skills or an honest empty line, and nothing without data', async () => {
    host = document.createElement('div'); document.body.append(host)
    const root = createRoot(host)
    await act(async () => root.render(<SelfWeekLine selfWeek={{ listen: 2, speak: 0, read: 1, write: 0 }} />))
    expect(host.textContent).toContain('듣기 +2 · 읽기 +1')
    await act(async () => root.render(<SelfWeekLine selfWeek={{ listen: 0, speak: 0, read: 0, write: 0 }} />))
    expect(host.textContent).toContain('아직 늘어난 기능이 없어요')
    await act(async () => root.render(<SelfWeekLine selfWeek={null} />))
    expect(host.textContent).toBe('')
    act(() => root.unmount())
  })
})
