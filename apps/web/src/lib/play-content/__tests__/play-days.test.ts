// apps/web/src/lib/play-content/__tests__/play-days.test.ts
import { describe, expect, it } from 'vitest'
import { computeGrowth } from '../growth'
import { dayStamps } from '../play-days'

describe('모험 일지 도장 — 누적 논 날(연속 아님)', () => {
  it('문턱에 닿은 도장만 찍히고 다음까지 남은 날을 알려 준다', () => {
    const state = dayStamps(8)
    expect(state.stamps.filter(item => item.got).map(item => item.stamp.at)).toEqual([1, 3, 7])
    expect(state).toMatchObject({ next: { at: 14 }, left: 6 })
    expect(dayStamps(120)).toMatchObject({ next: null, left: 0 })
  })
  it('쉬는 날이 있어도 누적 날 수는 줄지 않는다', () => {
    const at = (day: number) => new Date(Date.UTC(2026, 11, day, 3))
    const receipts = [1, 2, 9, 9, 20].map(day => ({ kind: 'listen', at: at(day), correct: null, assisted: false }))
    const growth = computeGrowth(receipts as never, [], at(21))
    expect(growth.playDays).toBe(4)
  })
})
