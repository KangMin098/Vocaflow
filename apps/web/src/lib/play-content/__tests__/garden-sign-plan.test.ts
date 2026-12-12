// apps/web/src/lib/play-content/__tests__/garden-sign-plan.test.ts
// 낱말 팻말 제안: 아직 꽂지 않은 밭끼리 같은 낱말이 겹치지 않고, 한 밭에 꽂거나 새로 심어도 다른 밭의 제안이 바뀌지 않는다.
import { describe, expect, it } from 'vitest'
import { signSuggestions, signWordForPlanting, type Plot } from '../garden'

const POOL = ['apple', 'bag', 'bed', 'box', 'cat', 'dog', 'milk', 'sun']
const grow = (seed: Plot['seed'], plantedAt: number, extra: Partial<Plot> = {}): Plot => ({ seed, plantedAt, signDays: [], ...extra })
/** 꽂지 않은 밭 여섯 + 빈 밭 셋(심은 날이 서로 달라 salt 가 고루 섞인다) */
const unsigned = (): (Plot | null)[] => [grow('daisy', 3), grow('tulip', 2), null, grow('sunflower', 1), grow('daisy', 0), null, grow('rose', 5), grow('lavender', 4), null]
const words = (list: (string | null)[]) => list.filter((word): word is string => !!word)

describe('팻말 낱말 제안(밭 순서대로 · 겹치지 않게)', () => {
  it('꽂지 않은 밭들의 제안 낱말이 서로 다르다', () => {
    const plots = unsigned()
    const plan = signSuggestions(plots, POOL)
    expect(plan.map((word, index) => (plots[index] ? !!word : word === null))).toEqual(plan.map(() => true))
    expect(new Set(words(plan)).size).toBe(words(plan).length)
    // salt 가 같은 밭이 여럿이어도(옛 방식은 같은 낱말 milk 를 두 밭에 냈다) 서로 다르다
    const same = [grow('daisy', 0), grow('tulip', 7), grow('rose', 6), grow('daisy', 5)]
    const sameWords = words(signSuggestions(same, POOL))
    expect(sameWords).toHaveLength(4)
    expect(new Set(sameWords).size).toBe(4)
  })

  it('이미 꽂힌 낱말은 다른 밭에 제안하지 않고, 꽂힌 밭은 그 낱말을 그대로 보인다', () => {
    const plots = unsigned()
    plots[4] = grow('daisy', 0, { sign: 'milk' })
    const plan = signSuggestions(plots, POOL)
    expect(plan[4]).toBe('milk')
    expect(plan.filter(word => word === 'milk')).toHaveLength(1)
  })

  it('한 밭에 제안 낱말을 꽂아도 다른 밭의 제안은 바뀌지 않는다(안정성)', () => {
    const plots = unsigned()
    const before = signSuggestions(plots, POOL)
    for (const index of [0, 3, 7]) {
      const signed = plots.slice()
      signed[index] = { ...signed[index]!, sign: before[index]! }
      expect(signSuggestions(signed, POOL)).toEqual(before)
    }
    // 차례로 모두 꽂아도 처음 제안 그대로
    const all = plots.map((plot, index) => (plot ? { ...plot, sign: before[index]! } : null))
    expect(signSuggestions(all, POOL)).toEqual(before)
  })

  it('새로 심는 밭의 낱말은 다른 밭의 제안·꽂힌 낱말과 겹치지 않고, 심어도 다른 밭 제안이 그대로다', () => {
    const plots = unsigned()
    const before = signSuggestions(plots, POOL)
    const word = signWordForPlanting(plots, 2, 9, POOL)
    expect(word).not.toBeNull()
    expect(words(before)).not.toContain(word)
    const after = plots.slice()
    after[2] = grow('tulip', 9, { sign: word! })
    const plan = signSuggestions(after, POOL)
    expect(plan[2]).toBe(word)
    expect(plan.filter((_, index) => index !== 2)).toEqual(before.filter((_, index) => index !== 2))
  })

  it('다시 만날 낱말(prefer)을 먼저 — 그래도 밭끼리 겹치지 않는다', () => {
    const plots = [grow('daisy', 0), grow('tulip', 0), grow('rose', 0)]
    const plan = signSuggestions(plots, POOL, { prefer: ['bag', 'dog'] })
    expect(plan.slice(0, 2).sort()).toEqual(['bag', 'dog'])
    expect(['bag', 'dog']).not.toContain(plan[2])
    expect(signWordForPlanting([null], 0, 4, POOL, { prefer: ['sun'] })).toBe('sun')
  })

  it('낱말이 모자랄 때만 겹치고(꽂힌 낱말은 그래도 피한다), 낱말이 없으면 null', () => {
    const plots = [grow('daisy', 0, { sign: 'cat' }), grow('tulip', 1), grow('rose', 2), grow('daisy', 3)]
    const plan = signSuggestions(plots, ['cat', 'dog', 'sun'])
    expect(plan[0]).toBe('cat')
    expect(plan.slice(1, 3).sort()).toEqual(['dog', 'sun'])
    expect(['dog', 'sun']).toContain(plan[3])
    expect(signSuggestions(plots, [])).toEqual(['cat', null, null, null])
    expect(signWordForPlanting(plots, 1, 0, [])).toBeNull()
  })

  it('그림 없는 꽂힌 낱말은 새 제안으로 바꾸고, 제안이 필요 없는 밭(다 핀 밭)은 낱말을 쓰지 않는다', () => {
    const plots = [grow('daisy', 0, { sign: 'zebra' }), grow('tulip', 1), grow('rose', 2)]
    const plan = signSuggestions(plots, POOL, { valid: word => POOL.includes(word), active: (_, index) => index !== 2 })
    expect(POOL).toContain(plan[0])
    expect(plan[1]).not.toBe(plan[0])
    expect(plan[2]).toBeNull()
  })
})
