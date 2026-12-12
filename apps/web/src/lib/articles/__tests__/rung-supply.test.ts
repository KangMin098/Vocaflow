// apps/web/src/lib/articles/__tests__/rung-supply.test.ts
import { describe, expect, it } from 'vitest'
import { ARTICLE_RUNG_PUBLISH_TARGET_DRAFT, articleRungSupply } from '../rung-supply'

describe('articleRungSupply', () => {
  const rows = [
    { level: 2, asset: 'article', published: '30', candidates: '12' },
    { level: 2, asset: 'book', published: 9, candidates: 9 },
    { level: 3, asset: 'article', published: 150, candidates: 4 },
    { level: 1, asset: 'article', published: 0, candidates: 0 },
    { level: 12, asset: 'article', published: 5, candidates: 5 },
    { level: 4, asset: 'article', published: 'x', candidates: 1 },
  ]
  it('article 행만 칸 순서로 모으고 목표 대비 부족분을 계산한다', () => {
    const s = articleRungSupply(rows)
    expect(s.target).toBe(ARTICLE_RUNG_PUBLISH_TARGET_DRAFT)
    expect(s.rows).toEqual([
      { level: 1, ready: 0, published: 0, shortfall: 100 },
      { level: 2, ready: 12, published: 30, shortfall: 70 },
      { level: 3, ready: 4, published: 150, shortfall: 0 },
    ])
    expect(s.totalPublished).toBe(180)
    expect(s.totalReady).toBe(16)
    expect(s.totalShortfall).toBe(170)
  })
  it('목표를 바꿀 수 있고 모양이 이상한 입력에도 던지지 않는다', () => {
    expect(articleRungSupply(rows, 50).rows[1]!.shortfall).toBe(20)
    expect(articleRungSupply(null).rows).toEqual([])
    expect(articleRungSupply([null, 3, {}]).rows).toEqual([])
  })
})
