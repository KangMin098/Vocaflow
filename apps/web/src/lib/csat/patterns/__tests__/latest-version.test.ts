// apps/web/src/lib/csat/patterns/__tests__/latest-version.test.ts
import { describe, expect, it } from 'vitest'
import { latestVersions } from '../latest-version'

describe('latestVersions', () => {
  it('문항마다 published 최신 version 하나를 고른다', () => {
    const m = latestVersions([
      { item_id: 'a#1', version: 3 }, { item_id: 'a#1', version: 5 }, { item_id: 'a#1', version: 4 },
      { item_id: 'b#2', version: 1 }, { item_id: null, version: 9 }, { item_id: 'c#3', version: '2' },
    ])
    expect([...m]).toEqual([['a#1', 5], ['b#2', 1]])
  })
})
