// apps/web/src/lib/play-content/__tests__/growth-extras.test.ts
import { describe, expect, it } from 'vitest'
import { courseGrowth, thenAndNow } from '../growth'

const DAY = 86400000
describe('course growth and then-vs-now', () => {
  it('counts the skills a finished course practised, ignoring unmapped kinds', () => {
    expect(courseGrowth(['listen', 'initial', 'repeat', 'book', 'trace', 'mystery'])).toEqual({ listen: 2, speak: 1, read: 1, write: 1 })
  })
  it('pairs the oldest and newest voice only when at least a week apart', () => {
    const clip = (id: string, day: number) => ({ id, createdAt: day * DAY })
    expect(thenAndNow([clip('a', 0)])).toBeNull()
    expect(thenAndNow([clip('a', 0), clip('b', 6)])).toBeNull()
    const pair = thenAndNow([clip('m', 4), clip('n', 20), clip('o', 1)])
    expect([pair?.then.id, pair?.now.id, pair?.days]).toEqual(['o', 'n', 19])
  })
})
