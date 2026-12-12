// apps/web/src/lib/play-content/__tests__/garden-skill-weather.test.ts
// 기능별 꽃(그 기능 놀이를 한 논 날 +1) · 단계가 거꾸로 가지 않음 · 날씨(결정적) · 네 화단
import { describe, expect, it } from 'vitest'
import {
  breedPairs, cleanGarden, daysToNext, EMPTY_GARDEN, gardenBeds, gardenEarned, gardenSpent, gardenWeather, harvest, harvestCoins, monthOfDay, plant, plotGrown, plotProgress,
  plotSkill, plotStage, plotStars, RIPE_STAGE, SEEDS, seedOf, settleGarden, solveWeather, WEATHER, weatherChoices, WEATHERS, weatherSolved, water, type GardenState, type Plot, type Weather,
} from '../garden'
import { SKILLS } from '../growth'

const DAY = 20_000
const withPlots = (list: Record<number, Plot>, extra: Partial<GardenState> = {}): GardenState => {
  const plots = EMPTY_GARDEN.plots.slice()
  for (const [index, plot] of Object.entries(list)) plots[Number(index)] = plot
  return { ...EMPTY_GARDEN, ...extra, plots }
}
const none = { listen: 0, speak: 0, read: 0, write: 0 }
/** 1970-01-01 = 0 인 일 번호(시계를 읽지 않고 날짜로 계산) */
const dayOf = (year: number, month: number, date: number) => Date.UTC(year, month - 1, date) / 86_400_000

describe('기능별 꽃 — 씨앗마다 키우는 기능', () => {
  it('모든 씨앗은 기능을 하나 가지며, 가장 싼 넷이 네 기능을 하나씩 맡는다', () => {
    for (const seed of SEEDS) expect(SKILLS).toContain(seed.skill)
    expect(new Set(SEEDS.slice(0, 4).map(seed => seed.skill))).toEqual(new Set(SKILLS))
    expect(SEEDS.map(seed => [seed.id, seed.skill])).toEqual([
      ['daisy', 'listen'], ['tulip', 'speak'], ['sunflower', 'read'], ['lavender', 'write'], ['rose', 'speak'], ['starbell', 'listen'],
    ])
    // 새 색 꽃은 모양 꽃의 기능
    expect(plotSkill({ seed: 'tulip', plantedAt: 0, hue: 'orange-tulip' })).toBe('speak')
  })
})

describe('자람 = 논 날 + 그 기능 놀이를 한 날', () => {
  const daisy = () => withPlots({ 0: { seed: 'daisy', plantedAt: 5 } })

  it('심은 뒤 논 날이 있고 오늘 그 기능 놀이를 했으면 하루 한 번 +1 칸', () => {
    const next = settleGarden(daisy(), 6, DAY, { ...none, listen: 2 }, true)
    expect(next.plots[0]).toMatchObject({ boost: 1, boostDay: DAY })
    expect(plotGrown(next.plots[0]!, 6)).toBe(2)
    expect(plotStage(next.plots[0]!, 6)).toBe(2)
    // 같은 날 다시 정리해도 더하지 않는다(바뀐 것 없음 → 같은 값)
    expect(settleGarden(next, 6, DAY, { ...none, listen: 5 }, true)).toBe(next)
    // 다음 날 또 들으면 한 칸 더 → 다 핌
    const ripe = settleGarden(next, 7, DAY + 1, { ...none, listen: 1 }, true)
    expect(plotStage(ripe.plots[0]!, 7)).toBe(RIPE_STAGE)
  })

  it('다른 기능 놀이만 했거나, 심은 뒤 논 날이 없으면 더하지 않는다(그날 심기 전 논 것은 세지 않는다)', () => {
    const other = settleGarden(daisy(), 6, DAY, { ...none, speak: 3, read: 1 }, true)
    expect(other.plots[0]?.boost).toBeUndefined()
    // 오늘 놀고 나서 심은 밭(논 날 수 = 심은 날 논 날 수): 오늘은 자람 칸이 아니므로 기능 칸도 없다
    const fresh = daisy()
    expect(settleGarden(fresh, 5, DAY, { ...none, listen: 3 }, true)).toBe(fresh)
  })

  it('다 핀 꽃에는 더하지 않고, 기능 칸은 자람 칸 수를 넘지 않는다', () => {
    const ripe = withPlots({ 0: { seed: 'daisy', plantedAt: 0 } })
    const next = settleGarden(ripe, 9, DAY, { ...none, listen: 1 }, true)
    expect(next.plots[0]?.boost).toBeUndefined()
    expect(next.plots[0]?.peak).toBe(RIPE_STAGE)
    expect(cleanGarden({ plots: [{ seed: 'daisy', plantedAt: 0, boost: 99, peak: 9 }] }).plots[0]).toEqual({ seed: 'daisy', plantedAt: 0, boost: 3, peak: RIPE_STAGE })
  })

  it('다다른 단계는 논 날 수가 줄어든 기록이 와도 거꾸로 가지 않는다', () => {
    const plot: Plot = { seed: 'sunflower', plantedAt: 10 }
    const seen = settleGarden(withPlots({ 0: plot }), 14, DAY, none, false)
    expect(seen.plots[0]?.peak).toBe(2)
    // 기록이 줄어도(14 → 11) 봉오리 그대로
    expect(plotStage(seen.plots[0]!, 11)).toBe(2)
    expect(plotStage(seen.plots[0]!, 0)).toBe(2)
    expect(daysToNext(seen.plots[0]!, 11)).toBe(2)
    // 저장·다시 읽기에도 남는다
    const again = cleanGarden(JSON.parse(JSON.stringify(seen)))
    expect(plotStage(again.plots[0]!, 11)).toBe(2)
    // 씨앗 단계(0)는 적지 않는다 — 옛 저장값 모양 그대로
    expect(settleGarden(withPlots({ 0: plot }), 10, DAY, none, false)).toEqual(withPlots({ 0: plot }))
  })

  it('자람 막대는 단계 안에서 0~1', () => {
    const plot: Plot = { seed: 'rose', plantedAt: 0 }
    expect(plotProgress(plot, 0)).toBe(0)
    expect(plotProgress(plot, 1)).toBeCloseTo(1 / 3)
    expect(plotProgress(plot, 9)).toBe(1)
  })

  it('기능 놀이로 빨리 자라도 별이 깎이지 않는다 — 필요한 물 준 날도 그만큼 줄어든다', () => {
    // 장미 9칸: 매일 말하기 + 물 → 4일 기능 칸 + 5 논 날에 핀다. 물 4번이면 별 3
    let state = plant(EMPTY_GARDEN, 0, 'rose', 0, 100)
    for (let n = 1; n <= 5; n += 1) {
      state = settleGarden(state, n, DAY + n, { ...none, speak: 1 }, true)
      if (n <= 4) state = water(state, 0, DAY + n, true, n)
    }
    const rose = state.plots[0]!
    expect(rose.boost).toBe(4)
    expect(plotStage(rose, 5)).toBe(RIPE_STAGE)
    expect(plotStars(rose)).toBe(3)
    // 거둘 때 금화 규칙은 그대로(장부: 씨앗값까지 refunded, 넘는 몫 earned)
    const done = harvest(state, 0, 5)
    expect(done.refunded).toBe(seedOf('rose').price)
    expect(gardenEarned(done)).toBe(harvestCoins('rose', 3) - seedOf('rose').price)
    expect(gardenSpent(done)).toBe(0)
  })

  it('교배 날도 기능 칸만큼 앞당겨진다', () => {
    const tulip: Plot = { seed: 'tulip', plantedAt: 0, quality: 2, boost: 1 }
    const daisy: Plot = { seed: 'daisy', plantedAt: 0, quality: 2, boost: 1 }
    expect(breedPairs(withPlots({ 0: tulip, 1: daisy }), 2)).toEqual([{ a: 0, b: 1, hybrid: 'pink-tulip', day: 3, target: 2 }])
  })

  it('옛 저장값은 새 필드 없이 그대로, 깨진 새 필드는 버린다', () => {
    const old = cleanGarden({ plots: [{ seed: 'rose', plantedAt: 2 }], vase: [], paid: 24, refunded: 0 })
    expect(old.plots[0]).toEqual({ seed: 'rose', plantedAt: 2 })
    expect(old.weatherDay).toBeUndefined()
    const broken = cleanGarden({ plots: [{ seed: 'rose', plantedAt: 2, boost: -1, boostDay: 1.5, peak: 'x' }], weatherDay: -4 })
    expect(broken.plots[0]).toEqual({ seed: 'rose', plantedAt: 2 })
    expect(broken.weatherDay).toBeUndefined()
  })
})

describe('날씨 — 일 번호로 정해진다(확률 없음)', () => {
  it('달력 셈이 맞다', () => {
    expect(monthOfDay(0)).toBe(1)
    expect(monthOfDay(dayOf(2026, 12, 12))).toBe(12)
    expect(monthOfDay(dayOf(2024, 2, 29))).toBe(2)
    expect(monthOfDay(dayOf(2025, 3, 1))).toBe(3)
    expect(monthOfDay(dayOf(2025, 8, 31))).toBe(8)
  })

  it('같은 날은 늘 같은 날씨, 한 해에 네 날씨가 모두 오고, 눈은 겨울에만 온다', () => {
    const start = dayOf(2026, 1, 1)
    const seen = new Set<Weather>()
    for (let day = start; day < start + 365; day += 1) {
      const weather = gardenWeather(day)
      expect(gardenWeather(day)).toBe(weather)
      expect(WEATHERS).toContain(weather)
      seen.add(weather)
      const month = monthOfDay(day)
      if (weather === 'snowy') expect(month === 12 || month <= 2).toBe(true)
    }
    expect(seen).toEqual(new Set(WEATHERS))
    expect(gardenWeather(Number.NaN)).toBe(gardenWeather(0))
  })

  it('날씨 그림은 4개 모두(정답 포함), 자리는 날마다 바뀐다', () => {
    for (const day of [0, 1, 2, 3, DAY]) {
      const list = weatherChoices(day)
      expect(new Set(list)).toEqual(new Set(WEATHERS))
      expect(list).toContain(gardenWeather(day))
    }
    expect(new Set([0, 1, 2, 3].map(day => weatherChoices(day)[0])).size).toBe(4)
    for (const weather of WEATHERS) expect(WEATHER[weather].english).toMatch(/^[a-z]+$/)
  })

  it('맞히면 그날을 적고 자라는 밭에 물을 준다, 틀리면 그대로', () => {
    const weather = gardenWeather(DAY)
    const wrong = WEATHERS.find(item => item !== weather)!
    const state = withPlots({ 0: { seed: 'rose', plantedAt: 0 }, 1: { seed: 'daisy', plantedAt: 0 } })
    expect(solveWeather(state, DAY, wrong, true, 1)).toBe(state)
    const solved = solveWeather(state, DAY, weather, true, 1)
    expect(weatherSolved(solved, DAY)).toBe(true)
    expect(solved.plots[0]).toMatchObject({ wateredDay: DAY, quality: 1 })
    // 자라는 밭은 모두 물을 받는다(다 핀 밭은 물을 주지 않는다)
    expect(solved.plots[1]).toMatchObject({ wateredDay: DAY })
    expect(solveWeather(withPlots({ 0: { seed: 'daisy', plantedAt: 0 } }), DAY, weather, true, 9).plots[0]?.wateredDay).toBeUndefined()
    // 다음 날은 다시 맞혀야 한다
    expect(weatherSolved(solved, DAY + 1)).toBe(false)
    // 저장·다시 읽기
    expect(cleanGarden(JSON.parse(JSON.stringify(solved))).weatherDay).toBe(DAY)
  })

  it('맞힌 날 나중에 심은 밭도 정리할 때 물을 받는다(이미 준 밭은 그대로)', () => {
    const solved = solveWeather(EMPTY_GARDEN, DAY, gardenWeather(DAY), true, 3)
    const planted = plant(solved, 0, 'tulip', 3, 100)
    const settled = settleGarden(planted, 3, DAY, { ...none, read: 1 }, true)
    expect(settled.plots[0]).toMatchObject({ wateredDay: DAY, quality: 1 })
    expect(settleGarden(settled, 3, DAY, { ...none, read: 1 }, true)).toBe(settled)
  })
})

describe('네 화단 — 이번 주 기능별 놀이로 꽃 높이', () => {
  it('가장 많이 한 기능이 3, 안 한 기능은 0, 자라는 꽃 수를 센다', () => {
    const state = withPlots({ 0: { seed: 'daisy', plantedAt: 0 }, 1: { seed: 'starbell', plantedAt: 0 }, 2: { seed: 'tulip', plantedAt: 0, hue: 'orange-tulip' } })
    const beds = gardenBeds(state, { listen: { week: 12, today: 2 }, speak: { week: 4, today: 0 }, read: { week: 1, today: 0 }, write: { week: 0, today: 0 } })
    expect(beds.map(bed => bed.skill)).toEqual(SKILLS)
    expect(beds.map(bed => bed.level)).toEqual([3, 1, 1, 0])
    expect(beds.map(bed => bed.planted)).toEqual([2, 1, 0, 0])
    expect(beds[0].today).toBe(2)
    const even = gardenBeds(EMPTY_GARDEN, { listen: { week: 6, today: 0 }, speak: { week: 6, today: 0 }, read: { week: 5, today: 0 }, write: { week: 4, today: 0 } })
    expect(even.map(bed => bed.level)).toEqual([3, 3, 3, 2])
    expect(gardenBeds(EMPTY_GARDEN, { listen: { week: Number.NaN, today: -1 }, speak: { week: 0, today: 0 }, read: { week: 0, today: 0 }, write: { week: 0, today: 0 } }).every(bed => bed.level === 0 && bed.today === 0)).toBe(true)
  })
})
