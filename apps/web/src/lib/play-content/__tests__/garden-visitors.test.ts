// apps/web/src/lib/play-content/__tests__/garden-visitors.test.ts
import { describe, expect, it } from 'vitest'
import { bloomCounts, EMPTY_GARDEN, GARDEN_VISITOR, gardenVisitors, MAX_VISITORS, RIPE_STAGE, seedOf, WEATHERS, type GardenState } from '../garden'

describe('gardenVisitors — 살아 있는 정원 손님(기록·날씨로만 정해진다)', () => {
  it('핀 꽃이 없으면 어떤 날씨·기록에도 아무도 오지 않는다', () => {
    for (const weather of WEATHERS) expect(gardenVisitors(0, weather, { topStars: 3, playedToday: true })).toEqual([])
    expect(gardenVisitors(-2, 'sunny')).toEqual([])
    expect(gardenVisitors(Number.NaN, 'sunny')).toEqual([])
  })

  it('눈 오는 날은 모두 숨고, 비 오는 날은 무당벌레 한 마리만', () => {
    expect(gardenVisitors(6, 'snowy', { topStars: 6, playedToday: true })).toEqual([])
    expect(gardenVisitors(6, 'rainy', { topStars: 6, playedToday: true })).toEqual(['ladybug'])
  })

  it('나비는 맑은 날 핀 꽃 2송이마다 한 마리 — 별 3 핀 꽃마다 한 마리 더(최대 3)', () => {
    expect(gardenVisitors(1, 'sunny')).toEqual(['butterfly'])
    expect(gardenVisitors(2, 'sunny')).toEqual(['butterfly'])
    expect(gardenVisitors(1, 'sunny', { topStars: 1 })).toEqual(['butterfly', 'butterfly'])
    // 별 3 수는 핀 꽃 수를 넘지 못한다(깨진 값으로 손님이 늘지 않는다)
    expect(gardenVisitors(1, 'sunny', { topStars: 9 })).toEqual(['butterfly', 'butterfly'])
    expect(gardenVisitors(2, 'sunny', { topStars: 2 }).filter(kind => kind === 'butterfly')).toHaveLength(3)
    // 바람 부는 날 나비는 오지 않는다
    expect(gardenVisitors(2, 'windy', { topStars: 2 })).toEqual([])
  })

  it('벌은 오늘 영어로 논 날에만 온다(맑음·바람)', () => {
    expect(gardenVisitors(2, 'sunny', { playedToday: false })).not.toContain('bee')
    expect(gardenVisitors(2, 'sunny', { playedToday: true })).toEqual(['butterfly', 'bee'])
    expect(gardenVisitors(2, 'windy', { playedToday: true })).toEqual(['bee'])
    expect(gardenVisitors(6, 'windy', { playedToday: true })).toEqual(['bee', 'bee', 'ladybug'])
  })

  it('핀 꽃이 3송이 이상이면 무당벌레가 오고, 모두 합쳐 최대 MAX_VISITORS', () => {
    expect(gardenVisitors(2, 'sunny')).not.toContain('ladybug')
    expect(gardenVisitors(3, 'sunny')).toEqual(['butterfly', 'butterfly', 'ladybug'])
    const crowd = gardenVisitors(12, 'sunny', { topStars: 12, playedToday: true })
    expect(crowd).toHaveLength(MAX_VISITORS)
    expect(crowd).toEqual(['butterfly', 'butterfly', 'butterfly', 'bee', 'bee'])
  })

  it('같은 입력이면 늘 같은 손님(확률 없음) · 영어 이름이 있다', () => {
    expect(gardenVisitors(4, 'sunny', { topStars: 1, playedToday: true })).toEqual(gardenVisitors(4, 'sunny', { topStars: 1, playedToday: true }))
    expect(Object.values(GARDEN_VISITOR).map(item => item.english)).toEqual(['butterfly', 'bee', 'ladybug'])
  })

  it('bloomCounts: 다 핀 밭과 그중 별 3 꽃만 센다(자라는 밭·빈 밭은 세지 않는다)', () => {
    const tulipDays = seedOf('tulip').daysPerStage * RIPE_STAGE
    const state: GardenState = {
      ...EMPTY_GARDEN,
      plots: [
        { seed: 'tulip', plantedAt: 0, quality: tulipDays },
        { seed: 'tulip', plantedAt: 0 },
        { seed: 'tulip', plantedAt: 9 },
        ...EMPTY_GARDEN.plots.slice(3),
      ],
    }
    expect(bloomCounts(state, 10)).toEqual({ bloomed: 2, topStars: 1 })
    expect(bloomCounts(EMPTY_GARDEN, 10)).toEqual({ bloomed: 0, topStars: 0 })
  })
})
