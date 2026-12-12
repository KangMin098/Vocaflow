// apps/web/src/lib/play-content/__tests__/dragon.test.ts
import { describe, expect, it } from 'vitest'
import { dragonNext, dragonStage } from '../dragon'
import type { PlayGrowth } from '../growth'

function growth(speak: number, known: number, other = 0): PlayGrowth {
  const s = (total: number) => ({ total, today: 0, week: 0 })
  return { skills: { listen: s(other), speak: s(speak), read: s(0), write: s(0) }, words: { known, met: known, next: 10, previous: 0 }, listening: { week: null, lastWeek: null }, daysThisWeek: 0 }
}

describe('영어 드래곤 단계 — 실제 기록만', () => {
  it('기록이 없으면 알도 없다', () => { expect(dragonStage(growth(0, 0), 1)).toBeNull() })
  it('첫 놀이는 알', () => { expect(dragonStage(growth(0, 0, 1), 1)?.stage).toBe(1) })
  it('말하기 5번이면 부화', () => { expect(dragonStage(growth(5, 0), 1)?.stage).toBe(2) })
  it('낱말 20개로 꼬마', () => { expect(dragonStage(growth(5, 20), 1)?.stage).toBe(3) })
  it('앞 단계를 건너뛰지 않는다 — 낱말이 많아도 말하기 없으면 알', () => { expect(dragonStage(growth(0, 500, 3), 9)?.stage).toBe(1) })
  it('비행은 레벨 3이 필요', () => {
    expect(dragonStage(growth(40, 120), 2)?.stage).toBe(4)
    expect(dragonStage(growth(40, 120), 3)?.stage).toBe(5)
  })
  it('다음 단계까지 남은 실제 횟수', () => {
    expect(dragonNext(growth(2, 0), 1, 1)).toMatchObject({ speak: 3, known: 0, level: 0 })
    expect(dragonNext(growth(40, 120), 3, 5)).toBeNull()
  })
})
