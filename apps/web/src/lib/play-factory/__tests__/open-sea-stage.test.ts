// apps/web/src/lib/play-factory/__tests__/open-sea-stage.test.ts
import { describe, expect, it } from 'vitest'

import { openSeaStage, openSeaStageFromSourceLevel, openSeaStageFromWordCount } from '../open-sea-stage'

describe('openSeaStageFromSourceLevel', () => {
  it('African Storybook 3·4 → 2·3단계', () => {
    expect(openSeaStageFromSourceLevel('african_storybook', '1')).toBe(1)
    expect(openSeaStageFromSourceLevel('african_storybook', '2')).toBe(1)
    expect(openSeaStageFromSourceLevel('african_storybook', '3')).toBe(2)
    expect(openSeaStageFromSourceLevel('african_storybook', 4)).toBe(3)
    expect(openSeaStageFromSourceLevel('african_storybook', '5')).toBe(4)
  })
  it("Let's Read 2·3 → 2·3단계", () => {
    expect(openSeaStageFromSourceLevel('lets_read', '0')).toBe(1)
    expect(openSeaStageFromSourceLevel('lets_read', '2')).toBe(2)
    expect(openSeaStageFromSourceLevel('lets_read', '3')).toBe(3)
    expect(openSeaStageFromSourceLevel('lets_read', '5')).toBe(4)
  })
  it('수준 없는 원천·값은 null', () => {
    expect(openSeaStageFromSourceLevel('book_dash', '2')).toBeNull()
    expect(openSeaStageFromSourceLevel('african_storybook', null)).toBeNull()
    expect(openSeaStageFromSourceLevel('african_storybook', '')).toBeNull()
    expect(openSeaStageFromSourceLevel('lets_read', '2.5')).toBeNull()
    expect(openSeaStageFromSourceLevel('lets_read', '9')).toBeNull()
  })
})

describe('openSeaStage', () => {
  it('StoryWeaver level 이 있으면 그대로(기존 경로 불변)', () => {
    expect(openSeaStage({ source: 'storyweaver', swLevel: 3, sourceLevel: null })).toBe(3)
    expect(openSeaStage({ source: 'gdl', swLevel: 2, sourceLevel: null })).toBe(2)
  })
  it('없으면 원천 수준 매핑', () => {
    expect(openSeaStage({ source: 'african_storybook', swLevel: null, sourceLevel: '4' })).toBe(3)
    expect(openSeaStage({ source: 'gdl', swLevel: null, sourceLevel: null })).toBeNull()
  })
})

describe('openSeaStageFromWordCount', () => {
  it('경계 145 · 320 · 740 (미만)', () => {
    expect(openSeaStageFromWordCount(1)).toBe(1)
    expect(openSeaStageFromWordCount(144)).toBe(1)
    expect(openSeaStageFromWordCount(145)).toBe(2)
    expect(openSeaStageFromWordCount(319)).toBe(2)
    expect(openSeaStageFromWordCount(320)).toBe(3)
    expect(openSeaStageFromWordCount(739)).toBe(3)
    expect(openSeaStageFromWordCount(740)).toBe(4)
  })
  it('글 없는 책·미상은 null', () => {
    expect(openSeaStageFromWordCount(0)).toBeNull()
    expect(openSeaStageFromWordCount(null)).toBeNull()
    expect(openSeaStageFromWordCount('200')).toBeNull()
    expect(openSeaStageFromWordCount(Number.NaN)).toBeNull()
  })
})

describe('openSeaStage 대체 순서', () => {
  it('원천 수준 없으면 저장된 단계, 그다음 낱말 수', () => {
    expect(openSeaStage({ source: 'book_dash', swLevel: null, sourceLevel: null, storedStage: 3, wordCount: 100 })).toBe(3)
    expect(openSeaStage({ source: 'book_dash', swLevel: null, sourceLevel: null, wordCount: 200 })).toBe(2)
    expect(openSeaStage({ source: 'gdl', swLevel: null, sourceLevel: null, wordCount: 0 })).toBeNull()
  })
  it('원천 수준이 낱말 수보다 우선', () => {
    expect(openSeaStage({ source: 'lets_read', swLevel: null, sourceLevel: '3', wordCount: 50 })).toBe(3)
    expect(openSeaStage({ source: 'storyweaver', swLevel: 2, sourceLevel: null, wordCount: 2000 })).toBe(2)
  })
})
