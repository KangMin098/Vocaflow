// apps/web/src/lib/play-content/__tests__/garden.test.ts
import { describe, expect, it } from 'vitest'
import { CHEAPEST_SEED, cleanGarden, emptyPlotHint, daysToNext, EMPTY_GARDEN, flowerProfit, flowerSellPrice, gardenBag, gardenDecor, gardenEarned, gardenSpent, harvestChoices, harvestCoins, pickGardenDecor, placeGardenDecor, harvest, plant, plotStage, plotStars, PLOT_COUNT, RIPE_STAGE, SEEDS, seedOf, vaseBestStars, vaseCounts, vaseStarList, water, wateredCount, wateredToday, type GardenState, type SeedId } from '../garden'

describe('garden', () => {
  it('has 6 seeds and 6 plots, a 1-star harvest alone pays back less than the seed', () => {
    expect(SEEDS).toHaveLength(6)
    expect(EMPTY_GARDEN.plots).toHaveLength(PLOT_COUNT)
    for (const seed of SEEDS) expect(harvestCoins(seed.id, 1)).toBeLessThan(seed.price)
  })

  it('plants only on empty plots with enough coins', () => {
    const one = plant(EMPTY_GARDEN, 0, 'tulip', 5, 100)
    expect(one.plots[0]).toEqual({ seed: 'tulip', plantedAt: 5 })
    expect(gardenSpent(one)).toBe(10)
    expect(plant(one, 0, 'daisy', 5, 100)).toBe(one)
    expect(plant(EMPTY_GARDEN, 1, 'starbell', 5, 10)).toBe(EMPTY_GARDEN)
    expect(plant(EMPTY_GARDEN, 9, 'daisy', 5, 100)).toBe(EMPTY_GARDEN)
  })

  it('grows only by play days after planting and never withers', () => {
    const plot = { seed: 'sunflower' as const, plantedAt: 10 }
    expect(plotStage(plot, 10)).toBe(0)
    expect(plotStage(plot, 11)).toBe(0)
    expect(daysToNext(plot, 11)).toBe(1)
    expect(plotStage(plot, 12)).toBe(1)
    expect(plotStage(plot, 16)).toBe(RIPE_STAGE)
    expect(plotStage(plot, 999)).toBe(RIPE_STAGE)
    expect(daysToNext(plot, 999)).toBe(0)
    expect(plotStage(plot, 3)).toBe(0)
  })

  it('harvests ripe plants into the vase (1-star coins)', () => {
    const planted = plant(EMPTY_GARDEN, 2, 'rose', 0, 100)
    expect(harvest(planted, 2, 8)).toBe(planted)
    const done = harvest(planted, 2, 9)
    expect(done.plots[2]).toBeNull()
    expect(done.vase).toEqual(['rose'])
    expect(gardenSpent(done)).toBe(seedOf('rose').price - harvestCoins('rose', 1))
    expect(gardenEarned(done)).toBe(0)
    expect(done.harvests).toBe(1)
    expect(vaseCounts(done).rose).toBe(1)
    expect(harvest(done, 2, 9)).toBe(done)
  })

  it('cleans stored values', () => {
    expect(cleanGarden(null)).toEqual(EMPTY_GARDEN)
    const clean = cleanGarden({ plots: [{ seed: 'daisy', plantedAt: 3 }, { seed: 'weed', plantedAt: 1 }, { seed: 'tulip', plantedAt: 1.5 }], vase: ['rose', 'x', 'daisy'], paid: 0, refunded: 4 })
    expect(clean.plots).toHaveLength(PLOT_COUNT)
    expect(clean.plots[0]).toEqual({ seed: 'daisy', plantedAt: 3 })
    expect(clean.plots.slice(1).every(plot => plot === null)).toBe(true)
    expect(clean.vase).toEqual(['rose', 'daisy'])
    expect(clean.paid).toBe(6 + 4)
    expect(gardenSpent(clean)).toBe(6)
  })
})

describe('정원 꾸미기 줄 — 정원 아이템만 놓는다', () => {
  it('가진 정원 아이템을 놓고, 옮기고, 치운다', () => {
    const owned = ['holiday-tree', 'new-year-kite'] as const
    expect(gardenBag(EMPTY_GARDEN, [...owned])).toEqual(['holiday-tree', 'new-year-kite'])
    let state = placeGardenDecor(EMPTY_GARDEN, 0, 'holiday-tree', [...owned])
    expect(gardenDecor(state)).toEqual(['holiday-tree', null, null, null])
    state = placeGardenDecor(state, 2, 'holiday-tree', [...owned])
    expect(gardenDecor(state)).toEqual([null, null, 'holiday-tree', null])
    expect(gardenBag(state, [...owned])).toEqual(['new-year-kite'])
    expect(placeGardenDecor(state, 1, 'star-lamp', ['star-lamp'])).toBe(state)
    expect(placeGardenDecor(state, 1, 'pumpkin-lantern', [...owned])).toBe(state)
    state = pickGardenDecor(state, 2)
    expect(gardenDecor(state)).toEqual([null, null, null, null])
    expect(gardenSpent(state)).toBe(0)
  })
  it('옛 저장값(꾸미기 줄 없음)·깨진 값도 4칸으로 맞춘다', () => {
    expect(cleanGarden({ plots: [], vase: [] }).decor).toEqual([null, null, null, null])
    expect(cleanGarden({ decor: ['mic-flag', 'crown', 'mic-flag', 'pencil-fence'] }).decor).toEqual(['mic-flag', null, null, 'pencil-fence'])
  })
})

describe('물 주기 · 꽃 별', () => {
  const planted = () => plant(EMPTY_GARDEN, 0, 'rose', 0, 100)

  it('밭마다 하루 한 번만 물을 주고, 물만으로는 자라지 않는다', () => {
    let state = water(planted(), 0, 10, true, 0)
    expect(wateredToday(state.plots[0], 10)).toBe(true)
    expect(state.plots[0]?.quality).toBe(1)
    expect(water(state, 0, 10, true, 0)).toBe(state)
    expect(plotStage(state.plots[0]!, 0)).toBe(0)
    state = water(state, 0, 11, true, 0)
    expect(state.plots[0]?.quality).toBe(2)
    expect(wateredCount(state, 11)).toEqual({ watered: 1, planted: 1 })
    expect(water(state, 3, 11, true, 0)).toBe(state)
  })

  it('놀지 않은 날 물은 점수가 없고, 물을 걸러도 잃는 것이 없다', () => {
    const state = water(planted(), 0, 10, false, 0)
    expect(state.plots[0]?.quality).toBeUndefined()
    expect(plotStars(state.plots[0]!)).toBe(1)
    expect(plotStage(planted().plots[0]!, 9)).toBe(RIPE_STAGE)
  })

  it('다 자란 밭에는 물을 주지 않는다', () => {
    const state = planted()
    expect(water(state, 0, 10, true, 9)).toBe(state)
  })

  it('물 준 논 날 비율로 별 1~3, 거둔 꽃은 별을 지닌다', () => {
    let state = plant(EMPTY_GARDEN, 0, 'daisy', 0, 100)
    expect(plotStars(state.plots[0]!)).toBe(1)
    state = water(state, 0, 1, true, 0)
    expect(plotStars(state.plots[0]!)).toBe(2)
    state = water(state, 0, 2, true, 1)
    expect(plotStars(state.plots[0]!)).toBe(3)
    state = harvest(state, 0, 3)
    expect(state.vase).toEqual(['daisy'])
    expect(vaseStarList(state)).toEqual([3])
    expect(vaseBestStars(state).daisy).toBe(3)
  })

  it('옛 저장값은 별 1 · 깨진 별·점수는 정리된다', () => {
    const clean = cleanGarden({ vase: ['rose', 'x', 'daisy'], vaseStars: [3, 2, 9], plots: [{ seed: 'daisy', plantedAt: 0, quality: 99, wateredDay: 4 }] })
    expect(clean.vase).toEqual(['rose', 'daisy'])
    expect(clean.vaseStars).toEqual([3, 1])
    expect(clean.plots[0]).toEqual({ seed: 'daisy', plantedAt: 0, wateredDay: 4, quality: 3 })
    expect(vaseStarList({ ...EMPTY_GARDEN, vase: ['tulip'] })).toEqual([1])
  })

  it('시장 판 값은 옛 값 그대로(지난 판매 수입이 바뀌지 않는다)', () => {
    const old: Record<SeedId, number> = { daisy: 1, tulip: 2, sunflower: 3, lavender: 4, rose: 6, starbell: 10 }
    for (const seed of SEEDS) expect(flowerSellPrice(seed.id)).toBe(old[seed.id])
  })
})

describe('garden — 빈 밭 조건 · 영어 이름', () => {
  it('빈 밭 안내는 고른 씨앗·금화로 정해진다', () => {
    expect(emptyPlotHint(100, 'daisy')).toEqual({ ready: true, text: '눌러서 심기' })
    expect(emptyPlotHint(100, null).ready).toBe(false)
    expect(emptyPlotHint(0, null).text).toBe(`금화 ${CHEAPEST_SEED}개 더 모으면 심어요`)
    expect(emptyPlotHint(5, 'rose').text).toBe(`금화 ${CHEAPEST_SEED - 5}개 더 모으면 심어요`)
  })
  it('모든 꽃은 영어 이름을 가진다', () => {
    for (const seed of SEEDS) expect(seed.english).toMatch(/^[a-z]+$/)
  })
})

describe('정원 경제 — 영어로 논 날 물을 준 별 3 꽃만 확실한 이득', () => {
  // 수치 고정: [씨앗값, 자라는 논 날, 거둔 금화 별1/별2/별3, 판 값, 이득 별1/별2/별3]
  const TABLE: Record<SeedId, [number, number, [number, number, number], number, [number, number, number]]> = {
    daisy: [6, 3, [5, 6, 8], 1, [0, 1, 3]],
    tulip: [10, 3, [8, 9, 13], 2, [0, 1, 5]],
    sunflower: [14, 6, [11, 13, 19], 3, [0, 2, 8]],
    lavender: [18, 6, [14, 16, 23], 4, [0, 2, 9]],
    rose: [24, 9, [18, 21, 32], 6, [0, 3, 14]],
    starbell: [36, 12, [26, 31, 48], 10, [0, 5, 22]],
  }

  it('씨앗별 값·기간·거둔 금화·이득이 표와 같다', () => {
    for (const seed of SEEDS) {
      const [price, days, coins, sell, profit] = TABLE[seed.id]
      expect(seed.price).toBe(price)
      expect(seed.daysPerStage * RIPE_STAGE).toBe(days)
      expect([1, 2, 3].map(stars => harvestCoins(seed.id, stars))).toEqual(coins)
      expect(flowerSellPrice(seed.id)).toBe(sell)
      expect([1, 2, 3].map(stars => flowerProfit(seed.id, stars))).toEqual(profit)
    }
  })

  it('별 1 은 팔면 본전, 별 2 는 조금, 별 3 만 씨앗값의 절반 가까이 이득', () => {
    for (const seed of SEEDS) {
      expect(flowerProfit(seed.id, 1)).toBe(0)
      expect(flowerProfit(seed.id, 2)).toBeGreaterThan(0)
      expect(flowerProfit(seed.id, 2) / seed.price).toBeLessThanOrEqual(0.2)
      expect(flowerProfit(seed.id, 3) / seed.price).toBeGreaterThanOrEqual(0.4)
      expect(flowerProfit(seed.id, 3)).toBeGreaterThanOrEqual(3 * flowerProfit(seed.id, 2))
      // 별을 알 수 없는 값은 별 1, 넘치는 값은 별 3
      expect(harvestCoins(seed.id, Number.NaN)).toBe(harvestCoins(seed.id, 1))
      expect(harvestCoins(seed.id, 9)).toBe(harvestCoins(seed.id, 3))
    }
  })

  it('씨앗마다 기간과 이득이 달라 고를 이유가 있다', () => {
    const pairs = new Set(SEEDS.map(seed => `${seed.daysPerStage}:${seed.gain}`))
    expect(pairs.size).toBe(SEEDS.length)
    const perDay = SEEDS.map(seed => seed.gain / (seed.daysPerStage * RIPE_STAGE))
    expect(new Set(perDay.map(value => value.toFixed(2))).size).toBeGreaterThanOrEqual(5)
    // 같은 3일 꽃이면 비싼 튤립이 이득이 크고, 가장 긴 별방울꽃이 한 송이 이득이 가장 크다
    expect(seedOf('tulip').gain).toBeGreaterThan(seedOf('daisy').gain)
    expect(Math.max(...SEEDS.map(seed => seed.gain))).toBe(seedOf('starbell').gain)
  })

  it('물을 다 준 별 3 꽃은 거두기만 해도 씨앗값보다 많이 받는다(이득은 earned 로)', () => {
    let state = plant(EMPTY_GARDEN, 0, 'tulip', 0, 100)
    state = water(state, 0, 1, true, 0)
    state = water(state, 0, 2, true, 1)
    expect(plotStars(state.plots[0]!)).toBe(3)
    state = harvest(state, 0, 3)
    expect(state.refunded).toBe(10)
    expect(gardenEarned(state)).toBe(3)
    expect(gardenSpent(state)).toBe(0)
    // 지갑 순변화 = −지출 + 이득 = +3, 팔면 +2 더 = gain 5
    expect(gardenEarned(state) - gardenSpent(state) + flowerSellPrice('tulip')).toBe(seedOf('tulip').gain)
  })

  it('물을 거른 꽃도 잃는 것은 없다(시들지 않고, 팔면 본전)', () => {
    let state = plant(EMPTY_GARDEN, 0, 'starbell', 0, 100)
    expect(plotStage(state.plots[0]!, 500)).toBe(RIPE_STAGE)
    state = harvest(state, 0, 500)
    expect(state.vase).toEqual(['starbell'])
    expect(gardenSpent(state) - gardenEarned(state)).toBe(flowerSellPrice('starbell'))
  })
})

describe('정원 저장값 — 옛 데이터가 깨지지 않는다', () => {
  it('옛 저장값(earned·harvests 없음)은 이득 0, 거둔 횟수 = 꽃병 수', () => {
    const old = cleanGarden({ plots: [{ seed: 'rose', plantedAt: 2 }], vase: ['daisy', 'tulip'], paid: 40, refunded: 8, decor: [] })
    expect(gardenEarned(old)).toBe(0)
    expect(old.harvests).toBe(2)
    expect(old.paid).toBe(40)
    expect(old.refunded).toBe(8)
    expect(old.plots[0]).toEqual({ seed: 'rose', plantedAt: 2 })
    const next = harvest(old, 0, 11)
    expect(next.harvests).toBe(3)
  })

  it('깨진 이득 값은 거둔 횟수 × 한 번의 최대 이득까지만', () => {
    const maxBonus = Math.max(...SEEDS.map(seed => harvestCoins(seed.id, 3) - seed.price))
    expect(cleanGarden({ vase: ['daisy'], earned: 9999 }).earned).toBe(maxBonus)
    expect(cleanGarden({ vase: [], earned: 50 }).earned).toBe(0)
    expect(cleanGarden({ vase: [], earned: -3, harvests: 'x' }).earned).toBe(0)
    expect(cleanGarden({ vase: ['daisy'], harvests: 5, earned: 4 })).toMatchObject({ harvests: 5, earned: 4 })
  })

  it('거둔 뒤 저장하고 다시 읽어도 같은 값이다', () => {
    let state: GardenState = plant(EMPTY_GARDEN, 1, 'daisy', 0, 100)
    state = water(state, 1, 1, true, 0)
    state = water(state, 1, 2, true, 1)
    state = harvest(state, 1, 3)
    expect(cleanGarden(JSON.parse(JSON.stringify(state)))).toEqual(state)
  })
})

describe('거둘 때 듣고 고르기 — 그림 3개', () => {
  it('정답을 포함한 서로 다른 3개, 같은 salt 면 같은 목록', () => {
    for (const seed of SEEDS) {
      for (const salt of [0, 1, 2, 7, 13, 99, -4]) {
        const list = harvestChoices(seed.id, salt)
        expect(list).toHaveLength(3)
        expect(new Set(list).size).toBe(3)
        expect(list).toContain(seed.id)
        expect(harvestChoices(seed.id, salt)).toEqual(list)
      }
    }
  })
  it('정답 자리가 salt 에 따라 바뀐다', () => {
    const spots = new Set([0, 1, 2].map(salt => harvestChoices('rose', salt).indexOf('rose')))
    expect(spots.size).toBe(3)
    expect(harvestChoices('rose', Number.NaN)).toHaveLength(3)
  })
})
