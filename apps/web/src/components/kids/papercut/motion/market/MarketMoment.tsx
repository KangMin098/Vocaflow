// apps/web/src/components/kids/papercut/motion/market/MarketMoment.tsx
// OvenBake: 아이가 반죽을 넣으면 빵·케이크가 구워져 나온다 · CountScale: 들은 수만큼 저울에 올라간다 · MoreScale: 더 쌓인다 · GiveWord: 건네준다 · InBasket: 바구니에 넣는다.
// 셈을 물어보지 않는다. 맞힌 뒤에 뜻을 보여 줄 뿐이다.
'use client'
import { useCallback } from 'react'
import { MomentShell, type MomentCommon, type ShellIO } from '../MomentShell'
import type { SceneContext } from '../PixiStage'
import { buildMarketScene, type MarketAssets } from './market-scene'

type Common = MomentCommon & { assets: MarketAssets; item: string }
/** item = 구워져 나올 것의 그림(빵·케이크처럼 굽는 것만 넘긴다) */
export function OvenBake({ assets, item, length = 'full', auto = false, ...rest }: Common & { length?: 'full' | 'short'; /** 누르기를 기다리지 않는다(활동 사이에 뜻만 보여 줄 때) */ auto?: boolean }) {
  const build = useCallback((ctx: SceneContext, io: ShellIO) => buildMarketScene(ctx, io, { name: 'oven', assets, item }), [assets, item])
  return <MomentShell name="oven" build={build} {...(auto ? { first: length === 'short' ? 'bake-short' : 'bake' } : { first: null, afterTap: length === 'short' ? 'bake-short' : 'bake', tapLabel: 'Bake' })} {...rest} />
}
export type CountTo = 1 | 2 | 3 | 4 | 5
/** 다 올라간 뒤에 그 수를 들려준다 */
export function CountScale({ assets, item, count, ...rest }: Common & { count: CountTo }) {
  const build = useCallback((ctx: SceneContext, io: ShellIO) => buildMarketScene(ctx, io, { name: 'scale', assets, item, standing: 0, total: count }), [assets, item, count])
  return <MomentShell name="scale" build={build} first={`count-${count}`} {...rest} />
}
/** 쟁반에 둘 있던 데에 수북이 더 쌓인다. 몇 개인지 세게 만들지 않는다(처음에는 넷으로 멈춰 「four」로 읽혔다) */
export function MoreScale({ assets, item, ...rest }: Common) {
  const build = useCallback((ctx: SceneContext, io: ShellIO) => buildMarketScene(ctx, io, { name: 'scale', assets, item, standing: 2, total: 9, tray: true }), [assets, item])
  return <MomentShell name="more" build={build} first="more" {...rest} />
}
/** give: 들고 가서 손님에게 준다. guest = 받을 손님의 그림(투명) */
export function GiveWord({ assets, item, guest, ...rest }: Common & { guest: string }) {
  const build = useCallback((ctx: SceneContext, io: ShellIO) => buildMarketScene(ctx, io, { name: 'hand', assets, item, guest }), [assets, item, guest])
  return <MomentShell name="give" build={build} first="give" {...rest} />
}
/** in: 들고 가서 바구니에 넣는다 */
export function InBasket({ assets, item, ...rest }: Common) {
  const build = useCallback((ctx: SceneContext, io: ShellIO) => buildMarketScene(ctx, io, { name: 'hand', assets, item }), [assets, item])
  return <MomentShell name="in" build={build} first="in" {...rest} />
}
