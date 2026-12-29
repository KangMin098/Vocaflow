// apps/web/src/components/kids/papercut/motion/place/PlaceWalk.tsx
// 자리 찾기의 무대를 띄우는 층. 물음 화면은 부모의 것이고 children 으로 아래쪽에 얹는다. 이 층은 답이 맞았는지 받지 않는다.
//   ref.answered()  아이가 무엇이든 답했다(맞음 · 틀림 · 모르겠음 모두 같은 끄덕임)
//   ref.cross()     다음 섬으로 건넌다. 다 건너면 그 섬 번호
//   ref.settle()    여기가 시작 섬이다. 그 섬의 무리가 맞이하고 끝나면 그 섬 번호. 이어서 부모가 첫 만남(MeetMoment)을 연다
// 저장하지 않는다. 그림이 서지 못하면 cross · settle 이 곧바로 번호를 돌려주어 길을 막지 않는다.
'use client'
import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState, type ReactNode } from 'react'
import { sfx, type SfxName } from '@/lib/play-content/sfx'
import { INTRO_NAME, type Who } from '../grow/cast'
import { PixiStage, type SceneContext } from '../PixiStage'
import { buildWalkScene, ISLANDS, type WalkHandle } from './walk-scene'
import css from './place-walk.module.css'

export type PlaceWalkRef = { answered: () => void; cross: () => Promise<number>; settle: () => Promise<number> }
export const PlaceWalk = forwardRef<PlaceWalkRef, { /** 처음 서는 섬 */ start?: number; /** 함께 걷는 아이 */ guide?: Who; /** 물음을 놓는 동안 참. 무대가 위로 물러난다 */ asking?: boolean; reduced?: boolean; onReady?: () => void; children?: ReactNode }>(function PlaceWalk({ start = 1, guide = 'pip', asking = false, reduced = false, onReady, children }, ref) {
  const scene = useRef<WalkHandle | null>(null), island = useRef(start), [up, setUp] = useState(false), [moving, setMoving] = useState(false), [home, setHome] = useState(false), sound = useRef((n: string) => { sfx(n as SfxName) }).current
  const mount = useCallback(async (ctx: SceneContext) => (scene.current = await buildWalkScene(ctx, { start, guide })), [guide, start])
  useEffect(() => { if (up) void scene.current?.ask(asking) }, [asking, up])
  useImperativeHandle(ref, () => {
    const move = async (f: ((s: WalkHandle) => Promise<number>), without: () => number) => { const s = scene.current; if (!s) return (island.current = without()); setMoving(true); try { return (island.current = await f(s)) } finally { setMoving(false) } }
    return { answered: () => scene.current?.answer(sound), cross: () => move(s => s.cross(sound), () => Math.min(ISLANDS, island.current + 1)), settle: () => { setHome(true); return move(s => s.settle(sound), () => island.current) } }
  }, [sound])
  return (
    <div className={css.root} data-place-walk="" role="group" aria-label={INTRO_NAME[guide]}>
      <PixiStage name="place-walk" build={mount} reduced={reduced} onReady={() => { setUp(true); onReady?.() }} onFallback={() => { scene.current = null; onReady?.() }} />
      {moving && <button type="button" className={css.skip} aria-label="Skip" onClick={() => scene.current?.skip()} />}
      {children ? <div className={css.panel} data-on={asking && !moving && !home ? '' : undefined}>{children}</div> : null}
    </div>
  )
})
