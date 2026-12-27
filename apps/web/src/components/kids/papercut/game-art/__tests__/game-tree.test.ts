// apps/web/src/components/kids/papercut/game-art/__tests__/game-tree.test.ts
import { describe, expect, it } from 'vitest'
import { branchFruits, FRUIT_EVERY, FRUIT_MAX, treeImageStage } from '../GameTree'
import type { PlayGrowth } from '@/lib/play-content/growth'

const growth = (totals: [number, number, number, number]): PlayGrowth => ({
  skills: { listen: { total: totals[0], today: 0, week: 0 }, speak: { total: totals[1], today: 0, week: 0 }, read: { total: totals[2], today: 0, week: 0 }, write: { total: totals[3], today: 0, week: 0 } },
  words: { known: 0, met: 0, next: 0, previous: 0 }, listening: { week: null, lastWeek: null }, daysThisWeek: 0, playDays: 0,
} as unknown as PlayGrowth)

describe('영어 나무(3차 §3)', () => {
  it('성장 단계 → 그림 계단 여섯: 씨앗·새싹·묘목/가지 넷·가득한 나무·열매 나무', () => {
    expect(treeImageStage(1, 0, false)).toBe(1)
    expect(treeImageStage(2, 90, false)).toBe(2)
    expect(treeImageStage(3, 10, false)).toBe(3)
    expect(treeImageStage(3, 60, false)).toBe(4)
    expect(treeImageStage(4, 0, false)).toBe(5)
    expect(treeImageStage(5, 100, false)).toBe(5)
    expect(treeImageStage(5, 100, true)).toBe(6)
  })

  it('열매 = 그 가지(기능)에서 스스로 한 활동 수 ÷ FRUIT_EVERY, 가지마다 최대 FRUIT_MAX', () => {
    const f = branchFruits(growth([0, FRUIT_EVERY - 1, FRUIT_EVERY * 2, 999]))
    expect(f).toEqual({ listen: 0, speak: 0, read: 2, write: FRUIT_MAX })
  })
})
