// apps/web/src/lib/play-content/__tests__/growth.test.ts
import { describe, expect, it } from 'vitest'
import { computeGrowth, seoulDay, type GrowthReceipt } from '../growth'

// 2026-12-10(목) 한국 시간 낮 → 이번 주는 12-07(월)부터
const now = new Date('2026-12-10T03:00:00Z')
const at = (iso: string) => new Date(iso)
const r = (kind: string, iso: string, correct: boolean | null = null, assisted = false): GrowthReceipt => ({ kind, correct, assisted, at: at(iso) })

describe('computeGrowth', () => {
  it('counts the four skills as practice volume: total, today, this week', () => {
    const g = computeGrowth([
      r('listen', '2026-12-10T01:00:00Z'), r('repeat', '2026-12-10T01:00:00Z'), r('book', '2026-12-08T01:00:00Z'),
      r('trace', '2026-12-01T01:00:00Z'), r('unknown-kind', '2026-12-10T01:00:00Z'),
    ], [], now)
    expect(g.skills.listen).toEqual({ total: 1, today: 1, week: 1 })
    expect(g.skills.speak.today).toBe(1)
    expect(g.skills.read).toEqual({ total: 1, today: 0, week: 1 })
    expect(g.skills.write).toEqual({ total: 1, today: 0, week: 0 })
    expect(g.daysThisWeek).toBe(2)
  })
  it('uses the Seoul calendar day (late UTC evening counts as the next Korean day)', () => {
    expect(seoulDay(at('2026-12-09T15:30:00Z'))).toBe(seoulDay(at('2026-12-10T02:00:00Z')))
    const g = computeGrowth([r('listen', '2026-12-09T15:30:00Z')], [], now)
    expect(g.skills.listen.today).toBe(1)
  })
  it('measures first-try unassisted listening weekly, and not at all below five answers', () => {
    const thisWeek = [true, true, true, false, true].map(ok => r('listen', '2026-12-08T01:00:00Z', ok))
    const lastWeek = [true, false, false, true, false].map(ok => r('listen', '2026-12-02T01:00:00Z', ok))
    const assisted = r('listen', '2026-12-08T01:00:00Z', true, true)
    const g = computeGrowth([...thisWeek, assisted, ...lastWeek], [], now)
    expect(g.listening).toEqual({ week: 67, lastWeek: 40 })
    expect(computeGrowth(thisWeek.slice(0, 4), [], now).listening.week).toBeNull()
  })
  it('counts a word as known only after two reviews and 90% recall, and places it on the curriculum ladder', () => {
    const memory = [
      ...Array.from({ length: 12 }, () => ({ reviews: 3, retrievability: 0.95 })),
      { reviews: 1, retrievability: 0.99 }, { reviews: 4, retrievability: 0.6 },
    ]
    expect(computeGrowth([], memory, now).words).toEqual({ known: 12, met: 14, next: 30, previous: 10 })
    expect(computeGrowth([], [], now).words).toEqual({ known: 0, met: 0, next: 10, previous: 0 })
  })
  it('ignores receipts from the future', () => {
    expect(computeGrowth([r('book', '2026-12-12T01:00:00Z')], [], now).skills.read.total).toBe(0)
  })
})
