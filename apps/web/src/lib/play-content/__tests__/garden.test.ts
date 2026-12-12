// apps/web/src/lib/play-content/__tests__/garden.test.ts
import { describe, expect, it } from 'vitest'
import { CHEAPEST_SEED, cleanGarden, emptyPlotHint, daysToNext, EMPTY_GARDEN, flowerSellPrice, gardenBag, gardenDecor, gardenSpent, pickGardenDecor, placeGardenDecor, harvest, plant, plotStage, plotStars, PLOT_COUNT, RIPE_STAGE, SEEDS, seedOf, vaseBestStars, vaseCounts, vaseStarList, water, wateredCount, wateredToday } from '../garden'

describe('garden', () => {
  it('has 6 seeds and 6 plots, refunds are partial', () => {
    expect(SEEDS).toHaveLength(6)
    expect(EMPTY_GARDEN.plots).toHaveLength(PLOT_COUNT)
    for (const seed of SEEDS) expect(seed.refund).toBeLessThan(seed.price)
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

  it('harvests ripe plants into the vase with a partial refund', () => {
    const planted = plant(EMPTY_GARDEN, 2, 'rose', 0, 100)
    expect(harvest(planted, 2, 8)).toBe(planted)
    const done = harvest(planted, 2, 9)
    expect(done.plots[2]).toBeNull()
    expect(done.vase).toEqual(['rose'])
    expect(gardenSpent(done)).toBe(seedOf('rose').price - seedOf('rose').refund)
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

  it('별이 높을수록 조금 더 받지만 돌려받은 금화 + 판 값은 씨앗값보다 적다', () => {
    for (const seed of SEEDS) {
      expect(flowerSellPrice(seed.id)).toBe(Math.max(1, Math.floor(seed.refund / 2)))
      expect(flowerSellPrice(seed.id, 1)).toBe(flowerSellPrice(seed.id))
      for (const stars of [1, 2, 3, 7]) expect(seed.refund + flowerSellPrice(seed.id, stars)).toBeLessThan(seed.price)
      expect(flowerSellPrice(seed.id, 3)).toBeGreaterThanOrEqual(flowerSellPrice(seed.id, 2))
      expect(flowerSellPrice(seed.id, 2)).toBeGreaterThanOrEqual(flowerSellPrice(seed.id, 1))
    }
    expect(flowerSellPrice('starbell', 3)).toBeGreaterThan(flowerSellPrice('starbell'))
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
