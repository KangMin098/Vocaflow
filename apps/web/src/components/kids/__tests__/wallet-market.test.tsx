// apps/web/src/components/kids/__tests__/wallet-market.test.tsx
// @vitest-environment happy-dom
import React from 'react'
import { createRoot } from 'react-dom/client'
import { act } from 'react-dom/test-utils'
import { afterEach, expect, it } from 'vitest'
import { useMarket, useWallet } from '../PlayCompanions'
import { SOUVENIR_PRICE } from '@/lib/play-content/expedition'
import { trackKey } from '@/lib/play-content/seasons'
import { LEGACY_ORDER_BONUS } from '@/lib/play-content/market'
import type { PlayGrowth } from '@/lib/play-content/growth'

const s = (n: number) => ({ total: n, today: 0, week: n })
const growth: PlayGrowth = { skills: { listen: s(10), speak: s(0), read: s(0), write: s(0) }, words: { known: 0, met: 0, next: 10, previous: 0 }, listening: { week: null, lastWeek: null }, daysThisWeek: 0, playDays: 0 }

let seen = { balance: 0, sell: () => {} }
function Probe() {
  const balance = useWallet(growth, 'kid-1')
  const [market, save] = useMarket('kid-1')
  seen = { balance, sell: () => save({ ...market, soldSouvenirs: [1] }) }
  return null
}

afterEach(() => { localStorage.clear() })

it('장터에서 팔면 지갑 금화가 그만큼 오르고, 보상 길 금화도 더해진다', () => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  const root = createRoot(document.createElement('div'))
  act(() => { root.render(<Probe />) })
  const before = seen.balance
  act(() => { seen.sell() })
  expect(seen.balance).toBe(before + SOUVENIR_PRICE)
  act(() => { localStorage.setItem('everyen-play-events:kid-1', JSON.stringify([trackKey('spring', 2027, 1, 1)])); seen.sell() })
  expect(seen.balance).toBe(before + SOUVENIR_PRICE + 5)
  act(() => { root.unmount() })
})

it('예전 하루짜리 주문 기록과 찜·꿈 저장값은 새 모양으로 읽어도 지갑 금화가 그대로다', () => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  localStorage.setItem('everyen-play-market:kid-1', JSON.stringify({ soldFlowers: {}, soldSouvenirs: [], gifts: [], wish: 'star-lamp', dream: 'treasure', orders: [{ day: 20_000, count: 1, souvenir: 2 }] }))
  const root = createRoot(document.createElement('div'))
  act(() => { root.render(<Probe />) })
  expect(seen.balance).toBe(10 + SOUVENIR_PRICE + LEGACY_ORDER_BONUS)
  act(() => { root.unmount() })
})
