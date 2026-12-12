// apps/web/src/lib/play-content/__tests__/garden.test.ts
import { describe, expect, it } from 'vitest'
import { BASE_COLOR, bookCounts, breedPairs, CHEAPEST_SEED, cleanGarden, COLOR_MIX, crossResult, GARDEN_EXPANSIONS, HYBRIDS, hybridChoices, MAX_PLOTS, nextExpansion, openPlots, plotCountFor, plotNeighbors, gardenColumns, plotCell, plotOrder, sproutHybrids, type Plot, emptyPlotHint, daysToNext, EMPTY_GARDEN, flowerProfit, flowerSellPrice, gardenBag, gardenDecor, gardenEarned, gardenSpent, harvestChoices, harvestCoins, pickGardenDecor, placeGardenDecor, harvest, plant, plotStage, plotStars, PLOT_COUNT, RIPE_STAGE, SEEDS, seedOf, vaseBestStars, vaseCounts, vaseStarList, water, wateredCount, wateredToday, type GardenState, type SeedId, addSignDay, pickSignWord, signChoices, signDayCount, signDayKey, waterWithSign } from '../garden'

describe('garden', () => {
  it('has 6 seeds and 6 open plots (12 stored), a 1-star harvest alone pays back less than the seed', () => {
    expect(SEEDS).toHaveLength(6)
    expect(PLOT_COUNT).toBe(6)
    expect(EMPTY_GARDEN.plots).toHaveLength(MAX_PLOTS)
    expect(openPlots(EMPTY_GARDEN, 0)).toBe(PLOT_COUNT)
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
    expect(clean.plots).toHaveLength(MAX_PLOTS)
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

/** 별 3 으로 다 자랄 밭(물을 다 준 꽃) */
const ripe3 = (seed: SeedId, plantedAt = 0): Plot => ({ seed, plantedAt, quality: seedOf(seed).daysPerStage * RIPE_STAGE })
const withPlots = (list: Record<number, Plot>): GardenState => {
  const plots = EMPTY_GARDEN.plots.slice()
  for (const [index, plot] of Object.entries(list)) plots[Number(index)] = plot
  return { ...EMPTY_GARDEN, plots }
}

describe('색 교배 — 규칙표(확률 없음)', () => {
  // 수치 고정: 부모 두 꽃 → 새 색 꽃 id · 영어 이름
  const RULES: [SeedId, SeedId, string, string][] = [
    ['tulip', 'sunflower', 'orange-tulip', 'orange tulip'],
    ['tulip', 'daisy', 'pink-tulip', 'pink tulip'],
    ['tulip', 'starbell', 'purple-tulip', 'purple tulip'],
    ['rose', 'sunflower', 'orange-rose', 'orange rose'],
    ['rose', 'daisy', 'pink-rose', 'pink rose'],
    ['rose', 'starbell', 'purple-rose', 'purple rose'],
    ['daisy', 'starbell', 'skyblue-daisy', 'sky blue daisy'],
    ['sunflower', 'starbell', 'green-sunflower', 'green sunflower'],
  ]

  it('규칙표가 고정돼 있고, 순서를 바꿔도 같은 새 색 꽃이다', () => {
    expect(HYBRIDS.map(item => [...item.parents, item.id, item.english])).toEqual(RULES)
    for (const [a, b, id] of RULES) {
      expect(crossResult(a, b)?.id).toBe(id)
      expect(crossResult(b, a)?.id).toBe(id)
    }
    // 같은 색끼리 · 같은 꽃끼리 · 규칙에 없는 짝은 새 색이 없다
    expect(crossResult('tulip', 'rose')).toBeNull()
    expect(crossResult('tulip', 'tulip')).toBeNull()
    expect(crossResult('lavender', 'daisy')).toBeNull()
  })

  it('새 색은 두 부모의 바탕색을 섞은 색(red + yellow = orange)이고, 영어 이름은 「색 + 꽃」이다', () => {
    expect(COLOR_MIX.find(rule => rule.mix.includes('red') && rule.mix.includes('yellow'))?.makes).toBe('orange')
    for (const item of HYBRIDS) {
      const [a, b] = item.parents
      const rule = COLOR_MIX.find(entry => (entry.mix[0] === BASE_COLOR[a] && entry.mix[1] === BASE_COLOR[b]) || (entry.mix[0] === BASE_COLOR[b] && entry.mix[1] === BASE_COLOR[a]))
      expect(rule?.makes).toBe(item.hue)
      expect(item.parents).toContain(item.seed)
      expect(item.english).toBe(`${item.hue} ${seedOf(item.seed).english}`)
    }
    expect(new Set(HYBRIDS.map(item => item.id)).size).toBe(HYBRIDS.length)
    expect(new Set(HYBRIDS.map(item => item.english)).size).toBe(HYBRIDS.length)
  })

  it('이웃 밭은 위·아래·왼·오른(대각선 아님) — 6·9칸은 한 줄 3칸', () => {
    expect(plotNeighbors(4, 9)).toEqual([1, 3, 5, 7])
    expect(plotNeighbors(0, 6)).toEqual([1, 3])
    expect(plotNeighbors(2, 6)).toEqual([1, 5])
    expect(plotNeighbors(5, 6)).toEqual([2, 4])
    expect(plotNeighbors(6, 6)).toEqual([])
    expect(plotNeighbors(8, 9)).toEqual([5, 7])
    expect(plotNeighbors(6, 9)).toEqual([3, 7])
  })

  it('12칸은 4열: 앞 9칸 자리는 그대로, 10~12번 밭이 오른쪽 넷째 열에 붙는다', () => {
    expect([6, 9, 12].map(gardenColumns)).toEqual([3, 3, 4])
    expect(plotCell(2, 12)).toEqual({ row: 0, col: 2 })
    expect(plotCell(9, 12)).toEqual({ row: 0, col: 3 })
    expect(plotCell(11, 12)).toEqual({ row: 2, col: 3 })
    // 화면 순서(위 줄부터 왼→오른) — 화면이 이 순서로 그리고 열 수만 gardenColumns 로 정하면 자리가 plotCell 과 같다
    expect(plotOrder(6)).toEqual([0, 1, 2, 3, 4, 5])
    expect(plotOrder(9)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8])
    expect(plotOrder(12)).toEqual([0, 1, 2, 9, 3, 4, 5, 10, 6, 7, 8, 11])
    expect(plotNeighbors(2, 12)).toEqual([1, 9, 5])
    expect(plotNeighbors(9, 12)).toEqual([2, 10])
    expect(plotNeighbors(10, 12)).toEqual([9, 5, 11])
    expect(plotNeighbors(11, 12)).toEqual([10, 8])
    expect(plotNeighbors(8, 12)).toEqual([5, 7, 11])
  })

  it('격자 자리는 칸마다 하나이고, 화면 순서대로 열 수만큼 놓으면 이웃이 보이는 그대로다', () => {
    for (const count of GARDEN_EXPANSIONS.map(step => step.plots)) {
      const columns = gardenColumns(count)
      const order = plotOrder(count)
      expect(new Set(order).size).toBe(count)
      order.forEach((index, position) => {
        // 화면 격자(자동 배치): position 번째 칸 = (position / 열 수, position % 열 수)
        expect(plotCell(index, count)).toEqual({ row: Math.floor(position / columns), col: position % columns })
      })
      for (let index = 0; index < count; index += 1) {
        for (const other of plotNeighbors(index, count)) {
          const a = plotCell(index, count)
          const b = plotCell(other, count)
          expect(Math.abs(a.row - b.row) + Math.abs(a.col - b.col)).toBe(1)
          expect(plotNeighbors(other, count)).toContain(index)
        }
      }
    }
  })

  it('밭이 늘어도 앞 9칸끼리의 이웃은 그대로다 — 맺힌 짝·새싹 자리가 바뀌지 않는다', () => {
    for (let index = 0; index < 9; index += 1) {
      const before = plotNeighbors(index, 9)
      const after = plotNeighbors(index, 12).filter(other => other < 9)
      expect(after.sort((x, y) => x - y)).toEqual([...before].sort((x, y) => x - y))
    }
    for (let index = 0; index < 6; index += 1) expect(plotNeighbors(index, 9).filter(other => other < 6).sort()).toEqual([...plotNeighbors(index, 6)].sort())
    // 6칸 때 맺힌 짝(0·1번)은 20일(12칸)에도 같은 짝·같은 새싹 자리
    const state = withPlots({ 0: ripe3('tulip'), 1: ripe3('sunflower') })
    expect(breedPairs(state, 6)[0]).toMatchObject({ a: 0, b: 1, target: 2 })
    expect(breedPairs(state, 25)[0]).toMatchObject({ a: 0, b: 1, target: 2 })
  })

  it('별 3 꽃 둘이 다 핀 다음 논 날, 옆 빈 밭에 새 색 꽃 새싹(1단계)이 돋는다 — 한 번만', () => {
    // 튤립은 논 날 3, 해바라기는 6 에 핀다 → 둘 다 핀 다음 논 날 = 7
    const state = withPlots({ 0: ripe3('tulip'), 1: ripe3('sunflower') })
    expect(breedPairs(state, 6)).toEqual([{ a: 0, b: 1, hybrid: 'orange-tulip', day: 7, target: 2 }])
    expect(sproutHybrids(state, 6)).toBe(state)
    const next = sproutHybrids(state, 7)
    expect(next.plots[2]).toEqual({ seed: 'tulip', plantedAt: 6, hue: 'orange-tulip' })
    expect(plotStage(next.plots[2]!, 7)).toBe(1)
    expect(next.plots[0]).toMatchObject({ bred: true })
    expect(next.plots[1]).toMatchObject({ bred: true })
    // 같은 짝은 되풀이하지 않고, 새 색 꽃은 금화를 쓰지 않는다
    expect(sproutHybrids(next, 30)).toBe(next)
    expect(next.paid).toBe(state.paid)
    // 같은 입력이면 늘 같은 결과(뽑기 아님)
    expect(sproutHybrids(state, 7)).toEqual(next)
  })

  it('논 날이 늦게 와도(화면을 늦게 열어도) 새싹은 돋는 날 새싹으로 보인다', () => {
    const next = sproutHybrids(withPlots({ 0: ripe3('rose'), 3: ripe3('daisy') }), 40)
    expect(next.plots[1]).toMatchObject({ seed: 'rose', hue: 'pink-rose' })
    expect(plotStage(next.plots[1]!, 40)).toBe(1)
  })

  it('별 3 이 아니거나, 덜 피었거나, 이웃이 아니면 교배하지 않는다', () => {
    expect(breedPairs(withPlots({ 0: { seed: 'tulip', plantedAt: 0 }, 1: ripe3('sunflower') }), 20)).toEqual([])
    expect(breedPairs(withPlots({ 0: ripe3('tulip'), 1: ripe3('sunflower', 10) }), 12)).toEqual([])
    expect(breedPairs(withPlots({ 0: ripe3('tulip'), 2: ripe3('sunflower') }), 20)).toEqual([])
    expect(breedPairs(withPlots({ 0: ripe3('tulip'), 4: ripe3('sunflower') }), 20)).toEqual([])
    expect(breedPairs(withPlots({ 0: ripe3('tulip'), 1: ripe3('rose') }), 20)).toEqual([])
  })

  it('옆에 빈 밭이 없으면 기다리고(잃는 것 없음), 빈 밭이 생기면 돋는다', () => {
    const full = withPlots({ 0: ripe3('tulip'), 1: ripe3('daisy'), 2: { seed: 'lavender', plantedAt: 0 }, 3: { seed: 'lavender', plantedAt: 0 }, 4: { seed: 'lavender', plantedAt: 0 } })
    expect(breedPairs(full, 8)).toEqual([{ a: 0, b: 1, hybrid: 'pink-tulip', day: 4, target: null }])
    expect(sproutHybrids(full, 8)).toBe(full)
    const freed = harvest(full, 3, 8)
    expect(sproutHybrids(freed, 8).plots[3]).toMatchObject({ hue: 'pink-tulip' })
  })

  it('새 색 꽃은 거두면 꽃 도감에 모인다 — 금화·꽃병과 섞이지 않는다', () => {
    const grown = sproutHybrids(withPlots({ 0: ripe3('tulip'), 1: ripe3('sunflower') }), 7)
    expect(harvest(grown, 2, 8)).toBe(grown)
    const done = harvest(grown, 2, 9)
    expect(done.plots[2]).toBeNull()
    expect(bookCounts(done)['orange-tulip']).toBe(1)
    expect(done.vase).toEqual(grown.vase)
    expect(done.refunded).toBe(grown.refunded)
    expect(gardenEarned(done)).toBe(gardenEarned(grown))
    expect(gardenSpent(done)).toBe(gardenSpent(grown))
  })

  it('새 색 꽃을 거둘 때 듣고 고르는 그림은 서로 다른 3개, 정답 포함', () => {
    for (const item of HYBRIDS) {
      for (const salt of [0, 1, 2, 5, 11, -3]) {
        const list = hybridChoices(item.id, salt)
        expect(list).toHaveLength(3)
        expect(new Set(list).size).toBe(3)
        expect(list).toContain(item.id)
        expect(hybridChoices(item.id, salt)).toEqual(list)
      }
    }
  })
})

describe('밭 확장 — 영어로 논 날 이정표', () => {
  it('이정표가 고정돼 있다: 0일 6칸 · 7일 9칸 · 20일 12칸', () => {
    expect(GARDEN_EXPANSIONS).toEqual([{ days: 0, plots: 6 }, { days: 7, plots: 9 }, { days: 20, plots: 12 }])
    expect([0, 6, 7, 19, 20, 999, Number.NaN, -5].map(plotCountFor)).toEqual([6, 6, 9, 9, 12, 12, 6, 6])
    expect(nextExpansion(3)).toEqual({ plots: 9, days: 7, left: 4 })
    expect(nextExpansion(7)).toEqual({ plots: 12, days: 20, left: 13 })
    expect(nextExpansion(20)).toBeNull()
  })

  it('열린 밭에만 심고, 심긴 밭은 숨기지 않는다', () => {
    expect(plant(EMPTY_GARDEN, 7, 'daisy', 6, 100)).toBe(EMPTY_GARDEN)
    expect(plant(EMPTY_GARDEN, 7, 'daisy', 7, 100).plots[7]).toEqual({ seed: 'daisy', plantedAt: 7 })
    expect(plant(EMPTY_GARDEN, 11, 'daisy', 20, 100).plots[11]).toEqual({ seed: 'daisy', plantedAt: 20 })
    expect(openPlots(withPlots({ 7: { seed: 'daisy', plantedAt: 7 } }), 0)).toBe(9)
    // 심긴 끝 칸은 이정표 칸 수(6·9·12)로 올린다 — 열 수와 상관없이 늘 완전한 격자
    expect(openPlots(withPlots({ 9: { seed: 'daisy', plantedAt: 7 } }), 0)).toBe(12)
    expect(openPlots(withPlots({ 5: { seed: 'daisy', plantedAt: 0 } }), 7)).toBe(9)
  })
})

describe('정원 저장값 — 교배·확장 필드는 선택 항목', () => {
  it('옛 6칸 저장값은 그대로 읽히고 뒤 6칸은 빈 밭, 새 필드는 생기지 않는다', () => {
    const old = { plots: [{ seed: 'rose', plantedAt: 2 }, null, { seed: 'daisy', plantedAt: 1, quality: 2 }, null, null, null], vase: ['tulip'], paid: 40, refunded: 8, decor: [] }
    const clean = cleanGarden(old)
    expect(clean.plots).toHaveLength(MAX_PLOTS)
    expect(clean.plots.slice(0, 6)).toEqual(old.plots)
    expect(clean.plots.slice(6).every(plot => plot === null)).toBe(true)
    expect(clean.book).toBeUndefined()
    expect(clean.seenPlots).toBeUndefined()
    expect(clean.paid).toBe(40)
    expect(bookCounts(clean)['orange-tulip']).toBe(0)
  })

  it('새 색 꽃 밭은 씨앗값 바닥에 넣지 않고, 모양이 어긋난 새 색 꽃은 비운다', () => {
    const clean = cleanGarden({ plots: [{ seed: 'tulip', plantedAt: 0, hue: 'orange-tulip' }, { seed: 'rose', plantedAt: 0, hue: 'orange-tulip' }, { seed: 'daisy', plantedAt: 0, hue: 'rainbow' }, { seed: 'daisy', plantedAt: 0, bred: true }], vase: [], paid: 0, refunded: 0 })
    expect(clean.plots[0]).toEqual({ seed: 'tulip', plantedAt: 0, hue: 'orange-tulip' })
    expect(clean.plots[1]).toBeNull()
    expect(clean.plots[2]).toBeNull()
    expect(clean.plots[3]).toEqual({ seed: 'daisy', plantedAt: 0, bred: true })
    expect(clean.paid).toBe(seedOf('daisy').price)
  })

  it('도감·본 밭 수는 정리되고, 저장 후 다시 읽어도 같다', () => {
    const clean = cleanGarden({ book: { 'orange-tulip': 2, 'pink-rose': -1, weed: 5, 'green-sunflower': 1.5 }, seenPlots: 99 })
    expect(clean.book).toEqual({ 'orange-tulip': 2 })
    expect(clean.seenPlots).toBe(MAX_PLOTS)
    let state: GardenState = sproutHybrids(withPlots({ 0: ripe3('tulip'), 1: ripe3('sunflower') }), 7)
    state = harvest(state, 2, 9)
    state = { ...state, seenPlots: 9 }
    const once = cleanGarden(JSON.parse(JSON.stringify(state)))
    expect(cleanGarden(JSON.parse(JSON.stringify(once)))).toEqual(once)
    expect(once.book).toEqual({ 'orange-tulip': 1 })
    expect(once.seenPlots).toBe(9)
    expect(once.plots[0]).toMatchObject({ seed: 'tulip', bred: true })
  })
})

describe('garden vase trimming keeps flowers spendable', () => {
  it('rolls trimmed vase flowers into a per-kind total so counts never shrink', () => {
    const vase = Array.from({ length: 300 }, (_, i) => (i % 2 ? 'tulip' : 'daisy') as SeedId)
    let state: GardenState = { ...EMPTY_GARDEN, vase, vaseStars: vase.map(() => 1 as const), harvests: 300, plots: [{ seed: 'daisy', plantedAt: 0 }, ...EMPTY_GARDEN.plots.slice(1)] }
    const before = vaseCounts(state)
    state = harvest(state, 0, 500)
    expect(state.vase).toHaveLength(300)
    expect(state.vaseOld).toEqual({ daisy: 1 })
    const after = vaseCounts(state)
    expect(after.daisy).toBe(before.daisy + 1)
    expect(after.tulip).toBe(before.tulip)
  })
  it('migrates an over-long legacy vase into the total and keeps stored totals', () => {
    const vase = Array.from({ length: 305 }, () => 'rose')
    const clean = cleanGarden({ vase, vaseOld: { daisy: 4, nope: 9 }, harvests: 2 })
    expect(clean.vase).toHaveLength(300)
    expect(clean.vaseOld).toEqual({ daisy: 4, rose: 5 })
    expect(vaseCounts(clean).rose).toBe(305)
    expect(clean.harvests).toBe(309)
    expect(cleanGarden({ vase: ['rose'] }).vaseOld).toBeUndefined()
  })
})

describe('낱말 팻말 — 간격 학습으로 여는 별 3', () => {
  /** 2026-12-12 · 12-13 일 번호(시계를 읽지 않는다) */
  const D12 = Date.UTC(2026, 11, 12) / 86_400_000
  const D13 = D12 + 1
  /** 별 3 품질이 이미 찬 팻말 규칙 튤립(물 품질만 보면 별 3) */
  const ready = (): GardenState => {
    const planted = plant(EMPTY_GARDEN, 0, 'tulip', 0, 100, 'cat')
    return { ...planted, plots: [{ ...planted.plots[0]!, quality: 2 }, ...planted.plots.slice(1)] }
  }

  it('일 번호를 YYYY-MM-DD 로 바꾼다(윤년·연말 포함)', () => {
    expect(signDayKey(0)).toBe('1970-01-01')
    expect(signDayKey(D12)).toBe('2026-12-12')
    expect(signDayKey(Date.UTC(2024, 1, 29) / 86_400_000)).toBe('2024-02-29')
    expect(signDayKey(Date.UTC(2026, 11, 31) / 86_400_000 + 1)).toBe('2027-01-01')
  })

  it('화면에서 심은 밭은 팻말 낱말과 빈 맞힌 날 목록을 갖고, 인자 없이 심은 밭은 옛 모양 그대로', () => {
    expect(plant(EMPTY_GARDEN, 0, 'tulip', 5, 100, 'Cat').plots[0]).toEqual({ seed: 'tulip', plantedAt: 5, sign: 'cat', signDays: [] })
    expect(plant(EMPTY_GARDEN, 0, 'tulip', 5, 100, null).plots[0]).toEqual({ seed: 'tulip', plantedAt: 5, signDays: [] })
    expect(plant(EMPTY_GARDEN, 0, 'tulip', 5, 100).plots[0]).toEqual({ seed: 'tulip', plantedAt: 5 })
  })

  it('같은 날 두 번 맞혀도 별 2 — 다른 날 또 맞히면 별 3', () => {
    let state = ready()
    expect(plotStars(state.plots[0]!)).toBe(2)
    state = waterWithSign(state, 0, D12, true, 0, true)
    expect(state.plots[0]!.signDays).toEqual(['2026-12-12'])
    expect(plotStars(state.plots[0]!)).toBe(2)
    // 같은 날 두 번째 응답은 받지 않는다(첫 응답만)
    expect(waterWithSign(state, 0, D12, true, 0, true)).toBe(state)
    // 동기화로 같은 날이 겹쳐 와도 하루로 센다
    expect(plotStars({ ...state.plots[0]!, signDays: ['2026-12-12', '2026-12-12'] })).toBe(2)
    state = waterWithSign(state, 0, D13, true, 0, true)
    expect(state.plots[0]!.signDays).toEqual(['2026-12-12', '2026-12-13'])
    expect(signDayCount(state.plots[0])).toBe(2)
    expect(plotStars(state.plots[0]!)).toBe(3)
  })

  it('틀려도 물은 주지만 별 진척(품질·맞힌 날)은 없다 — 잃는 것도 없다', () => {
    const start = plant(EMPTY_GARDEN, 0, 'tulip', 0, 100, 'cat')
    const wrong = waterWithSign(start, 0, D12, true, 0, false)
    expect(wrong.plots[0]).toMatchObject({ wateredDay: D12, signTry: D12, signDays: [] })
    expect(wrong.plots[0]!.quality).toBeUndefined()
    expect(wrong.paid).toBe(start.paid)
    const right = waterWithSign(start, 0, D12, true, 0, true)
    expect(right.plots[0]).toMatchObject({ wateredDay: D12, quality: 1, signDays: ['2026-12-12'] })
    // 놀지 않은 날 맞히면 날짜는 남고 품질은 그대로(옛 규칙과 같다)
    expect(waterWithSign(start, 0, D12, false, 0, true).plots[0]).toMatchObject({ signDays: ['2026-12-12'] })
    expect(waterWithSign(start, 0, D12, false, 0, true).plots[0]!.quality).toBeUndefined()
  })

  it('날씨로 이미 물을 받은 밭도 팻말에 답할 수 있다(물은 한 번만)', () => {
    const start = plant(EMPTY_GARDEN, 0, 'tulip', 0, 100, 'cat')
    const rained = water(start, 0, D12, true, 0)
    expect(rained.plots[0]!.quality).toBe(1)
    const answered = waterWithSign(rained, 0, D12, true, 0, true)
    expect(answered.plots[0]).toMatchObject({ quality: 1, signDays: ['2026-12-12'], signTry: D12 })
  })

  it('옛 밭(signDays 없음)은 옛 별 규칙 — 팻말에 답해도 맞힌 날을 만들지 않고, 팻말 낱말은 꽂는다', () => {
    let state = plant(EMPTY_GARDEN, 0, 'tulip', 0, 100)
    state = waterWithSign(state, 0, D12, true, 0, false, 'dog')
    expect(state.plots[0]).toMatchObject({ sign: 'dog', quality: 1 })
    expect(state.plots[0]!.signDays).toBeUndefined()
    state = waterWithSign(state, 0, D13, true, 0, false)
    expect(plotStars(state.plots[0]!)).toBe(3)
  })

  it('다 핀 밭에는 답하지 않는다', () => {
    const state = ready()
    expect(waterWithSign(state, 0, D12, true, 9, true)).toBe(state)
  })

  it('팻말 낱말은 다른 밭과 겹치지 않게, 다시 만날 낱말을 먼저 고른다(salt 로 정해짐)', () => {
    expect(pickSignWord([], [], 3)).toBeNull()
    expect(pickSignWord(['cat', 'dog', 'sun'], ['cat', 'dog'], 7)).toBe('sun')
    expect(pickSignWord(['cat', 'dog'], ['cat', 'dog'], 1)).toBe('dog')
    expect(pickSignWord(['cat', 'dog', 'sun'], [], 0, ['sun'])).toBe('sun')
    expect(pickSignWord(['cat', 'dog', 'sun'], [], 5)).toBe(pickSignWord(['cat', 'dog', 'sun'], [], 5))
  })

  it('그림 보기 3개: 정답 하나 + 내 낱말 먼저, 모자라면 목록에서', () => {
    const choices = signChoices('cat', ['cat', 'dog'], ['cat', 'dog', 'sun', 'tree'], 4)
    expect(choices).toHaveLength(3)
    expect(new Set(choices).size).toBe(3)
    expect(choices).toContain('cat')
    expect(choices).toContain('dog')
    expect(signChoices('cat', ['cat'], ['cat'], 0)).toEqual(['cat'])
    for (let salt = 0; salt < 6; salt += 1) expect(signChoices('cat', ['cat', 'dog', 'sun'], [], salt)).toContain('cat')
  })

  it('저장값 정리: 필드 없는 옛 밭은 그대로, 깨진 팻말 값은 걸러 내고 겹친 날은 하나로', () => {
    const old = cleanGarden({ plots: [{ seed: 'tulip', plantedAt: 0, quality: 2 }], vase: [], paid: 10, refunded: 0, decor: [] })
    expect(old.plots[0]).toEqual({ seed: 'tulip', plantedAt: 0, quality: 2 })
    expect(plotStars(old.plots[0]!)).toBe(3)
    const fresh = cleanGarden({ plots: [{ seed: 'tulip', plantedAt: 0, quality: 2, sign: 'Cat', signDays: ['2026-12-13', 'bad', 7, '2026-12-12', '2026-12-13'], signTry: 3 }], vase: [], paid: 10, refunded: 0, decor: [] })
    expect(fresh.plots[0]).toEqual({ seed: 'tulip', plantedAt: 0, quality: 2, sign: 'cat', signDays: ['2026-12-12', '2026-12-13'], signTry: 3 })
    const broken = cleanGarden({ plots: [{ seed: 'tulip', plantedAt: 0, sign: '<b>', signDays: 'x', signTry: -1 }], vase: [], paid: 10, refunded: 0, decor: [] })
    expect(broken.plots[0]).toEqual({ seed: 'tulip', plantedAt: 0 })
    expect(addSignDay(['2026-12-12'], '2026-12-12')).toEqual(['2026-12-12'])
    expect(addSignDay(undefined, 'nope')).toEqual([])
  })
})
