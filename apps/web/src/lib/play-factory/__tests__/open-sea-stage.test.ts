// apps/web/src/lib/play-factory/__tests__/open-sea-stage.test.ts
import { describe, expect, it } from 'vitest'

import { openSeaStage, openSeaStageFromSourceLevel } from '../open-sea-stage'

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
