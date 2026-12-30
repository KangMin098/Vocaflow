// apps/web/src/components/kids/papercut/motion/goods/__tests__/first-goods.test.ts
import { expect, it } from 'vitest'
import { firstGoods, inBasket } from '../room'
it('선반과 가방은 먼저, 바구니에 안 보이는 상품은 뒤에 받는다',()=>{
  const owned = ['pip','mip','tug'].flatMap(f=>['sticker','keyring','badge','stand','doll'].map(k=>f+'-'+k))
  const at = {'tug-doll':'s0-0'} as const
  const worn = {bag:['tug-badge']}
  const {first,later} = firstGoods(owned,at,1,worn)
  expect(first).toContain('tug-doll')
  expect(first).toContain('tug-badge')
  expect(first).toHaveLength(10)
  expect(later).toHaveLength(5)
  expect(inBasket(first,at,worn)).toEqual(inBasket(owned,at,worn))
  expect([...first,...later].sort()).toEqual([...owned].sort())
})
