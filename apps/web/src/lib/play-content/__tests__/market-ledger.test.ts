// apps/web/src/lib/play-content/__tests__/market-ledger.test.ts
import { describe, expect, it } from 'vitest'
import { COIN_RULES, economyProjection, LEARNER_PROFILES } from '../coins'
import { coinLedger, daysToGoal, goalChoices, goalPool, ledgerHeadline, ledgerRatios, ledgerTotals, owlGreeting, weekStartOf, type GoalItem, type LedgerInput } from '../market'

const base: LedgerInput = { playsWeek: 10, daysWeek: 3, playsTotal: 230, daysTotal: 8, wordsTotal: 7, marketTotal: 40, eventTotal: 25, care: [], weekStart: 100, decorTotal: 80, homeTotal: 140, gardenTotal: 12 }

describe('coin ledger', () => {
  it('uses COIN_RULES for this week and labels undated sources as total', () => {
    const ledger = coinLedger(base, COIN_RULES)
    expect(ledger.income.map(line => [line.key, line.amount, line.scope])).toEqual([
      ['plays', 10, 'week'], ['days', 6, 'week'], ['before', 220 + 5 * 2, 'total'], ['words', 7, 'total'], ['market', 40, 'total'],
      ['orders', 0, 'total'], ['events', 25, 'total'], ['harvest', 0, 'total'],
    ])
    expect(ledger.spend.map(line => [line.key, line.amount, line.scope])).toEqual([
      ['care', 0, 'week'], ['care-before', 0, 'total'], ['decor', 80, 'total'], ['home', 140, 'total'], ['garden', 12, 'total'], ['goods', 0, 'total'],
    ])
  })
  it('adds garden harvest profit as income when given', () => {
    const ledger = coinLedger({ ...base, gardenEarned: 9 }, COIN_RULES)
    expect(ledger.income.find(line => line.key === 'harvest')).toEqual({ key: 'harvest', label: '정원 수확', en: 'Garden harvest', amount: 9, scope: 'total' })
  })
  it('counts only care inside this week', () => {
    const care = [{ price: 5, day: 99 }, { price: 8, day: 100 }, { price: 20, day: 106 }, { price: 10, day: 107 }]
    const ledger = coinLedger({ ...base, care }, COIN_RULES)
    expect(ledger.spend[0].amount).toBe(28)
    // 이번 주 밖의 돌봄도 빠지지 않는다 — 「지난주까지 돌봄」
    expect(ledger.spend[1]).toMatchObject({ key: 'care-before', amount: 15, scope: 'total' })
  })
  it('never produces negative or fractional amounts', () => {
    const ledger = coinLedger({ ...base, playsWeek: -3, marketTotal: Number.NaN, decorTotal: 2.7 }, COIN_RULES)
    expect(ledger.income[0].amount).toBe(0)
    expect(ledger.income[4].amount).toBe(0)
    expect(ledger.spend[2].amount).toBe(2)
  })
  it('bar ratios are relative to the largest line', () => {
    expect(ledgerRatios(coinLedger(base, COIN_RULES).spend)).toEqual([0, 0, 80 / 140, 1, 12 / 140, 0])
    expect(ledgerRatios([{ key: 'a', label: 'a', en: 'a', amount: 0, scope: 'week' }])).toEqual([0])
  })
  it('week start matches the growth week rule', () => {
    for (const today of [100, 101, 106, 107]) {
      const start = weekStartOf(today)
      expect(today - start).toBeGreaterThanOrEqual(0)
      expect(today - start).toBeLessThan(7)
      expect(start).toBe(today - ((today + 3) % 7))
    }
  })
})

describe('saving goals — small and big', () => {
  const items: GoalItem[] = [
    { id: 'a', name: 'a', price: 30, kind: 'decor' },
    { id: 'b', name: 'b', price: 45, kind: 'furniture' },
    { id: 'c', name: 'c', price: 60, kind: 'furniture' },
    { id: 'd', name: 'd', price: 80, kind: 'decor' },
    { id: 'e', name: 'e', price: 35, kind: 'furniture' },
    { id: 'word-globe', name: 'g', price: 180, kind: 'furniture' },
    { id: 'treasure', name: 't', price: 300, kind: 'decor' },
    { id: 'mini-piano', name: 'p', price: 140, kind: 'furniture' },
    { id: 'aquarium', name: 'q', price: 120, kind: 'furniture' },
  ]
  it('splits the pool by price so no item is in both slots', () => {
    const small = goalPool(items, 'small').map(item => item.id)
    const big = goalPool(items, 'big').map(item => item.id)
    expect(small).toEqual(['a', 'e', 'b', 'c', 'd'])
    expect(big).toEqual(['aquarium', 'mini-piano', 'word-globe', 'treasure'])
    expect(small.filter(id => big.includes(id))).toEqual([])
  })
  it('small choices start at the cheapest item the child cannot afford yet', () => {
    expect(goalChoices(items, 'small', 40, 3).map(item => item.id)).toEqual(['b', 'c', 'd'])
    expect(goalChoices(items, 'small', 0, 3).map(item => item.id)).toEqual(['a', 'e', 'b'])
    // 다 살 수 있으면 가장 비싼 쪽 n개
    expect(goalChoices(items, 'small', 500, 2).map(item => item.id)).toEqual(['c', 'd'])
  })
  it('big choices mix the next reachable one with the dream items', () => {
    expect(goalChoices(items, 'big', 50, 3).map(item => item.id)).toEqual(['aquarium', 'word-globe', 'treasure'])
    expect(goalChoices(items, 'big', 130, 3).map(item => item.id)).toEqual(['mini-piano', 'word-globe', 'treasure'])
    expect(goalChoices(items, 'big', 1000, 3).map(item => item.id)).toEqual(['mini-piano', 'word-globe', 'treasure'])
  })
  it('estimates days from the typical daily earning', () => {
    const perDay = economyProjection(LEARNER_PROFILES.typical, 1)
    expect(perDay).toBe(11)
    expect(daysToGoal(300, 0, perDay)).toBe(28)
    expect(daysToGoal(180, 70, perDay)).toBe(10)
    expect(daysToGoal(140, 200, perDay)).toBe(0)
    expect(daysToGoal(140, 0, 0)).toBeNull()
  })
})

describe('ledger headline — where coins came from', () => {
  it('names the biggest source this week and the learning share, from ledger values only', () => {
    const ledger = coinLedger(base, COIN_RULES)
    const head = ledgerHeadline(ledger)
    expect(head.top).toMatchObject({ key: 'plays', label: '놀이', amount: 10 })
    expect(head.learnWeek).toBe(10 + 6)
    // 학습 행동 = 이번 주 놀이·논 날 + 지난주까지 놀이·논 날 + 기억한 낱말
    expect(head.learnTotal).toBe(10 + 6 + 230 + 7)
    expect(head.earnedTotal).toBe(ledgerTotals(ledger).income)
  })
  it('picks 논 날 when it earned more this week', () => {
    expect(ledgerHeadline(coinLedger({ ...base, playsWeek: 3, daysWeek: 4 }, COIN_RULES)).top).toMatchObject({ key: 'days', label: '논 날', amount: 8 })
  })
  it('has no top line when nothing was earned this week', () => {
    expect(ledgerHeadline(coinLedger({ ...base, playsWeek: 0, daysWeek: 0 }, COIN_RULES)).top).toBeNull()
  })
  it('leaves the 0-floor balancing line out of what was earned', () => {
    const ledger = coinLedger({ ...base, decorTotal: 5000 }, COIN_RULES)
    expect(ledger.income.at(-1)?.key).toBe('floor')
    const head = ledgerHeadline(ledger)
    expect(head.earnedTotal).toBe(ledgerTotals(ledger).income - ledger.income.at(-1)!.amount)
    expect(head.learnTotal).toBeLessThanOrEqual(head.earnedTotal)
  })
})

describe('owl greeting', () => {
  it('changes by hour', () => {
    expect(new Set([7, 13, 18, 23].map(owlGreeting)).size).toBe(4)
    expect(owlGreeting(2)).toBe(owlGreeting(23))
  })
})

describe('ledgerByScope', () => {
  it('한 기준의 들어온·쓴 금화를 같은 눈금으로 잰다', async () => {
    const { ledgerByScope } = await import('../market')
    const ledger = { income: [{ key: 'a', label: 'a', en: 'a', amount: 50, scope: 'week' as const }, { key: 'b', label: 'b', en: 'b', amount: 900, scope: 'total' as const }],
      spend: [{ key: 'c', label: 'c', en: 'c', amount: 100, scope: 'week' as const }] }
    const week = ledgerByScope(ledger, 'week')
    expect(week.map(line => [line.key, line.tone, line.ratio])).toEqual([['a', 'in', 0.5], ['c', 'out', 1]])
    expect(ledgerByScope(ledger, 'total').map(line => line.ratio)).toEqual([1])
  })
})

describe('ledgerSide · recommendGoal', () => {
  it('scales income and spending separately within one scope', async () => {
    const { ledgerSide, ledgerSum } = await import('../market')
    const ledger = coinLedger(base, COIN_RULES)
    expect(ledgerSide(ledger, 'in', 'total').map(line => [line.key, line.ratio])).toEqual([['before', 1], ['words', 7 / 230], ['market', 40 / 230], ['events', 25 / 230]])
    expect(ledgerSide(ledger, 'out', 'total').map(line => line.ratio)).toEqual([80 / 140, 1, 12 / 140])
    expect(ledgerSide(ledger, 'out', 'week').every(line => line.tone === 'out')).toBe(true)
    expect(ledgerSum(ledger, 'in', 'week')).toBe(16)
    expect(ledgerSum(ledger, 'out', 'total')).toBe(232)
  })
  it('recommends the cheapest item the child cannot yet afford, deterministically', async () => {
    const { recommendGoal } = await import('../market')
    const pool = [
      { id: 'b', name: 'B', price: 50, kind: 'decor' as const },
      { id: 'a', name: 'A', price: 50, kind: 'furniture' as const },
      { id: 'c', name: 'C', price: 20, kind: 'decor' as const },
      { id: 'd', name: 'D', price: 300, kind: 'furniture' as const },
    ]
    expect(recommendGoal(pool, 30)?.id).toBe('a')
    expect(recommendGoal(pool, 50)?.id).toBe('d')
    // 모두 살 수 있어도 추천이 비지 않는다 — 아직 못 산 것 중 가장 싼 것(지금 바로 살 수 있다)
    expect(recommendGoal(pool, 300)?.id).toBe('c')
    expect(recommendGoal([], 300)).toBeNull()
    expect(recommendGoal(pool, Number.NaN)?.id).toBe('c')
  })
})
