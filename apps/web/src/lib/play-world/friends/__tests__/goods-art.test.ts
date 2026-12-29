// apps/web/src/lib/play-world/friends/__tests__/goods-art.test.ts
import { describe, expect, it } from 'vitest'
import { cabinArt, shopArt, goodsItemArt, GOODS_ITEMS, GOODS_ART_BASE } from '../goods-art'

describe('64차 4B 선실 · 가게 그림', () => {
  it('선실은 선반 수와 같은 세 단계, 가게는 하나', () => {
    expect(cabinArt(0)).toBe(`${GOODS_ART_BASE}/goods-room/flat-cabin1.webp`)
    expect(cabinArt(10)).toBe(`${GOODS_ART_BASE}/goods-room/flat-cabin2.webp`)
    expect(cabinArt(30)).toBe(`${GOODS_ART_BASE}/goods-room/flat-cabin3.webp`)
    expect(shopArt()).toBe(`${GOODS_ART_BASE}/goods-room/flat-harbor-shop.webp`)
  })
  it('소품 51(deco 18 · item 6 · prop 27) · 없는 이름은 null', () => {
    expect(GOODS_ITEMS).toHaveLength(51)
    expect(GOODS_ITEMS.filter(n => n.startsWith('deco-'))).toHaveLength(18)
    expect(goodsItemArt('prop-mapisl1')).toMatch(/goods-room\/items\/prop-mapisl1\.webp$/)
    expect(goodsItemArt('nope')).toBeNull()
  })
})
