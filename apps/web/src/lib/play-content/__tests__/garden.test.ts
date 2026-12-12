// apps/web/src/lib/play-content/__tests__/garden.test.ts
import { describe, expect, it } from 'vitest'
import { cleanGarden, daysToNext, EMPTY_GARDEN, gardenBag, gardenDecor, gardenSpent, pickGardenDecor, placeGardenDecor, harvest, plant, plotStage, PLOT_COUNT, RIPE_STAGE, SEEDS, seedOf, vaseCounts } from '../garden'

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
