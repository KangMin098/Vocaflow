// apps/web/src/lib/play-content/__tests__/market-ledger.test.ts
import { describe, expect, it } from 'vitest'
import { COIN_RULES, economyProjection, LEARNER_PROFILES } from '../coins'
import { coinLedger, daysToGoal, dreamCandidates, EMPTY_MARKET, ledgerRatios, owlGreeting, setDream, weekStartOf, type LedgerInput } from '../market'

const base: LedgerInput = { playsWeek: 10, daysWeek: 3, playsTotal: 230, daysTotal: 8, wordsTotal: 7, marketTotal: 40, eventTotal: 25, care: [], weekStart: 100, decorTotal: 80, homeTotal: 140, gardenTotal: 12 }

describe('coin ledger', () => {
  it('uses COIN_RULES for this week and labels undated sources as total', () => {
    const ledger = coinLedger(base, COIN_RULES)
    expect(ledger.income.map(line => [line.key, line.amount, line.scope])).toEqual([
      ['plays', 10, 'week'], ['days', 6, 'week'], ['before', 220 + 5 * 2, 'total'], ['words', 7, 'total'], ['market', 40, 'total'],
      ['orders', 0, 'total'], ['events', 25, 'total'], ['harvest', 0, 'total'],
    ])
    expect(ledger.spend.map(line => [line.key, line.amount, line.scope])).toEqual([
      ['care', 0, 'week'], ['care-before', 0, 'total'], ['decor', 80, 'total'], ['home', 140, 'total'], ['garden', 12, 'total'],
    ])
  })
  it('adds garden harvest profit as income when given', () => {
    const ledger = coinLedger({ ...base, gardenEarned: 9 }, COIN_RULES)
    expect(ledger.income.find(line => line.key === 'harvest')).toEqual({ key: 'harvest', label: '정원 수확', amount: 9, scope: 'total' })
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
    expect(ledgerRatios(coinLedger(base, COIN_RULES).spend)).toEqual([0, 0, 80 / 140, 1, 12 / 140])
    expect(ledgerRatios([{ key: 'a', label: 'a', amount: 0, scope: 'week' }])).toEqual([0])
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

describe('dream goal', () => {
  const items = [
    { id: 'a', name: 'a', price: 30, kind: 'decor' as const },
    { id: 'word-globe', name: 'g', price: 180, kind: 'furniture' as const },
    { id: 'crown', name: 'c', price: 300, kind: 'decor' as const },
    { id: 'mini-piano', name: 'p', price: 140, kind: 'furniture' as const },
    { id: 'aquarium', name: 'q', price: 120, kind: 'furniture' as const },
  ]
  it('picks the three most expensive', () => {
    expect(dreamCandidates(items).map(item => item.id)).toEqual(['crown', 'word-globe', 'mini-piano'])
  })
  it('estimates days from the typical daily earning', () => {
    const perDay = economyProjection(LEARNER_PROFILES.typical, 1)
    expect(perDay).toBe(11)
    expect(daysToGoal(300, 0, perDay)).toBe(28)
    expect(daysToGoal(180, 70, perDay)).toBe(10)
    expect(daysToGoal(140, 200, perDay)).toBe(0)
    expect(daysToGoal(140, 0, 0)).toBeNull()
  })
  it('sets and toggles only known ids', () => {
    const known = ['crown']
    const set = setDream(EMPTY_MARKET, 'crown', known)
    expect(set.dream).toBe('crown')
    expect(setDream(set, 'crown', known).dream).toBeNull()
    expect(setDream(EMPTY_MARKET, 'nope', known)).toBe(EMPTY_MARKET)
  })
})

describe('owl greeting', () => {
  it('changes by hour', () => {
    expect(new Set([7, 13, 18, 23].map(owlGreeting)).size).toBe(4)
    expect(owlGreeting(2)).toBe(owlGreeting(23))
  })
})

describe('ledgerByScope · 찜 하나', () => {
  it('한 기준의 들어온·쓴 금화를 같은 눈금으로 잰다', async () => {
    const { ledgerByScope, cleanMarket } = await import('../market')
    const ledger = { income: [{ key: 'a', label: 'a', amount: 50, scope: 'week' as const }, { key: 'b', label: 'b', amount: 900, scope: 'total' as const }],
      spend: [{ key: 'c', label: 'c', amount: 100, scope: 'week' as const }] }
    const week = ledgerByScope(ledger, 'week')
    expect(week.map(line => [line.key, line.tone, line.ratio])).toEqual([['a', 'in', 0.5], ['c', 'out', 1]])
    expect(ledgerByScope(ledger, 'total').map(line => line.ratio)).toEqual([1])
    expect(cleanMarket({ wishes: ['nope', 'crown', 'hat'] }).wish).toBe('crown')
    expect(cleanMarket({ wish: ['crown', 'hat'] }).wish).toBe('crown')
  })
})

describe('ledgerSide · recommendDream', () => {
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
    const { recommendDream } = await import('../market')
    const pool = [
      { id: 'b', name: 'B', price: 50, kind: 'decor' as const },
      { id: 'a', name: 'A', price: 50, kind: 'furniture' as const },
      { id: 'c', name: 'C', price: 20, kind: 'decor' as const },
      { id: 'd', name: 'D', price: 300, kind: 'furniture' as const },
    ]
    expect(recommendDream(pool, 30)?.id).toBe('a')
    expect(recommendDream(pool, 50)?.id).toBe('d')
    expect(recommendDream(pool, 300)).toBeNull()
    expect(recommendDream(pool, Number.NaN)?.id).toBe('c')
  })
})
