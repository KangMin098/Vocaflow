// apps/web/src/lib/csat/patterns/__tests__/analysis-versions.test.ts
import { describe, expect, it } from 'vitest'

import { latestVersions } from '../analysis-versions'

describe('latestVersions — 문항별 published 최신 판본', () => {
  it('여러 판본 가운데 가장 큰 것을 고른다', () => {
    const m = latestVersions([{ item_id: 'A', version: 3 }, { item_id: 'A', version: 7 }, { item_id: 'B', version: 1 }, { item_id: 'A', version: 5 }])
    expect([...m]).toEqual([['A', 7], ['B', 1]])
  })
  it('판본이 없는 행은 건너뛴다', () => {
    expect(latestVersions([{ item_id: 'A', version: null }]).size).toBe(0)
  })
})
