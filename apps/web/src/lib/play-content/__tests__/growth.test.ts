// apps/web/src/lib/play-content/__tests__/growth.test.ts
import { describe, expect, it } from 'vitest'
import { computeGrowth, seoulDay, type GrowthReceipt, learnedCount } from '../growth'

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
  it('measures first-try unassisted reading the same way: only answered read plays, five or more', () => {
    const thisWeek = [r('sentence-picture', '2026-12-08T01:00:00Z', true), r('sentence-blank', '2026-12-08T01:00:00Z', true), r('read-pick', '2026-12-09T01:00:00Z', false), r('read-match', '2026-12-09T01:00:00Z', true), r('read-pick', '2026-12-10T01:00:00Z', true)]
    const lastWeek = [true, false, true, false, false].map(ok => r('read-pick', '2026-12-03T01:00:00Z', ok))
    const noAnswer = [r('book', '2026-12-08T01:00:00Z'), r('book', '2026-12-08T02:00:00Z')] // 정답이 없는 읽기(그림책)는 세지 않는다
    const assisted = r('sentence-picture', '2026-12-09T01:00:00Z', true, true) // 도움 받은 정답은 한 번에 맞힘이 아니다
    const listen = [true, true, true, true, true].map(ok => r('listen', '2026-12-08T01:00:00Z', ok)) // 듣기는 읽기 정답률에 섞이지 않는다
    const g = computeGrowth([...thisWeek, ...noAnswer, assisted, ...lastWeek, ...listen], [], now)
    expect(g.reading).toEqual({ week: 67, lastWeek: 40 })
    expect(g.listening.week).toBe(100)
    expect(computeGrowth([...thisWeek.slice(0, 4), ...noAnswer], [], now).reading).toEqual({ week: null, lastWeek: null })
  })
  it('counts a word as known only after two reviews and 90% recall, and places it on the curriculum ladder', () => {
    const memory = [
      ...Array.from({ length: 12 }, () => ({ reviews: 3, retrievability: 0.95 })),
      { reviews: 1, retrievability: 0.99 }, { reviews: 4, retrievability: 0.6 },
    ]
    expect(computeGrowth([], memory, now).words).toEqual({ known: 12, learned: 12, fading: 0, met: 14, next: 30, previous: 10 })
    expect(computeGrowth([], [], now).words).toEqual({ known: 0, learned: 0, fading: 0, met: 0, next: 10, previous: 0 })
  })
  it('keeps once-remembered words in learned (and the ladder) after they fade — resting never shrinks rewards', () => {
    const memory = [
      ...Array.from({ length: 10 }, () => ({ reviews: 3, retrievability: 0.95 })),
      ...Array.from({ length: 25 }, () => ({ reviews: 3, retrievability: 0.5, everKnown: true })),
      { reviews: 1, retrievability: 0.4, everKnown: false },
    ]
    expect(computeGrowth([], memory, now).words).toEqual({ known: 10, learned: 35, fading: 25, met: 36, next: 60, previous: 30 })
    expect(learnedCount({ words: { known: 7, met: 9, next: 10, previous: 0 } })).toBe(7)
  })
  it('ignores receipts from the future', () => {
    expect(computeGrowth([r('book', '2026-12-12T01:00:00Z')], [], now).skills.read.total).toBe(0)
  })
})
