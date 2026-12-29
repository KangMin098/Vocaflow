// apps/web/src/components/kids/papercut/motion/cast/BookHost.tsx
// 책 곁에 앉은 이야기꾼. 책을 펼치면 그 책을 들려주는 무리의 주인공이 걸어와 앉고, 읽는 동안 그 아이가 말한다. 글 · 이름표는 없다.
//   group 1 · 2 · 3   섬 1~3 · 4~5 · 6 의 이야기(PLAY_VOICE_CAST 의 이야기꾼). 그 무리에서 아이가 고른 주인공이 앉는다(고르기 전이면 첫째)
//   group null        무리의 목소리가 아닌 책(열린 바다 · 선생님): 지금의 「나」가 곁에서 듣는다. 입을 움직이지 않는다
// 투명한 층이라 부모가 크기와 자리를 준다. 누를 것이 아니고, 무엇도 세거나 저장하지 않는다.
'use client'
import { useCallback, useEffect, useRef, type CSSProperties } from 'react'
import { BODY_RIG, makeBodyKit } from '../body/parts'
import { ambientScale } from '../core'
import { BODY_SHEET, castSheet, type Group, type Who } from '../grow/cast'
import { growthNow, groupAt, leadNow, tellerOf } from '../grow/growth'
import { clamp, ease, hump, moveArm, sitting, step } from '../grow/stances'
import { PixiStage, type SceneContext } from '../PixiStage'
import { pipRig } from '../rig/pip-rig'

/** 그 섬의 이야기를 들려주는 무리 */
export const groupOfIsland = (island: number): Group => groupAt(island - 1)
const ISLES = ['sound-island', 'letter-island', 'phonics-island', 'word-island', 'sentence-island', 'story-island']
/** 앱의 섬 이름표(usePaperIslandId) → 무리. 섬이 아닌 곳이면 null(「나」가 곁에서 듣는다) */
export const groupOfIslandId = (id: string | null | undefined): Group | null => { const n = ISLES.indexOf(id ?? ''); return n < 0 ? null : groupOfIsland(n + 1) }
/** 유닛 · 책 이름에 든 섬(i4-l16-u1 · unit-fit4-i4-…). 섬이 안 적힌 것은 섬 1 의 것이다 */
export const islandOf = (id: string): number => +(/(?:^|-)i([1-6])-l\d/.exec(id)?.[1] ?? 1)
/** 걸어와 앉기까지(초). 책은 이것을 기다리지 않는다 */
export const SIT_S = 0.9

/** 서서 걸어올 때 머리가 잘리지 않게 그림판은 자리보다 위로 이만큼 크다 */
const ROOM = 1.45

export function BookHost({ group, telling, page = 0, who, reduced = false, paused, onReady, className, style }: {
  group: Group | null
  /** 지금 이야기를 읽고 있나 */ telling: boolean
  /** 몇째 쪽인가. 바뀌면 책을 한 번 들여다본다 */ page?: number
  who?: Who; reduced?: boolean; paused?: boolean; onReady?: () => void; className?: string; style?: CSSProperties
}) {
  const now = useRef({ telling, look: 1 }); now.current.telling = telling
  useEffect(() => { now.current.look = 0 }, [page])
  const me = who ?? (group ? tellerOf(group, growthNow()) : leadNow()), speaks = group !== null
  const build = useCallback(async ({ PIXI, root, size }: SceneContext) => {
    await PIXI.Assets.load([BODY_SHEET, ...(me === 'pip' ? [] : [castSheet(me)])])
    const H = 100, k = H / BODY_RIG.height, R = pipRig(PIXI, BODY_RIG, makeBodyKit(PIXI, PIXI.Assets.get(BODY_SHEET)).sprite, H, me, me === leadNow()), box = new PIXI.Container(), shade = new PIXI.Graphics().ellipse(0, 0, 34, 5).fill({ color: 0x3a2410, alpha: 0.24 }), J = R.joint; box.addChild(shade, R.view); root.addChild(box)
    let t = 0, come = reduced ? 1 : 0, say = 0, W = 1, Z = 1
    const fit = (w: number, h: number) => { W = w; Z = Math.min((h * 0.98) / ROOM / 88, w / 1.6 / 96); box.scale.set(Z); box.position.y = h * 0.97 }
    const draw = () => {
      const c = ease(come / 0.62), down = ease((come - 0.62) / 0.38), b = reduced ? 0 : Math.sin(t * 1.9); box.position.x = W * (0.3 + 0.5) / 1.6 - (1 - c) * W * 0.52
      let o: { x: number; y: number }
      if (down < 0.35) o = step(R, come < 0.62 ? (t * 12) % 8 : 14)
      else {
        o = sitting(R); const on = say, look = reduced ? 0 : hump(now.current.look); J('head').rotation = 0.02 * b + 0.05 * on * Math.sin(t * 3.1) + 0.07 * look; J('head').y += 3 * b; J('tail').rotation += 0.06 * b
        R.turn(0.25 + 0.55 * Math.max(look, on * (Math.sin(t * 0.9) > 0 ? 1 : 0.2))); R.eyes((t + 0.6) % 4.1 < 3.95, 7 * Math.max(look, 0.3), 5 * look); R.face(on > 0.5 ? 'happy' : 'smile')
        if (on > 0.02 && speaks) { R.front('arm-upper-r', true); moveArm(R, 'r', (R.stage() === 1 ? -0.95 : -1.1) + (reduced ? 0 : 0.09 * Math.sin(t * 2.3)), -0.55 + (reduced ? 0 : 0.14 * Math.sin(t * 3.1)), on); R.openHand('r', on > 0.4); R.mouth(reduced || Math.sin(t * 15) + 0.5 * Math.sin(t * 6.1) > -0.35 ? 'mouthOpen' : 'mouthSmile') }
        else if (on > 0.02) { J('head').rotation += 0.09 * on; R.face('smile'); R.mouth('mouthSmile') }
        o.y -= (1 - down) * 60
      }
      R.view.position.set(o.x * k, o.y * k); R.view.scale.set(k)
    }
    const s = size(); fit(s.w, s.h); draw()
    return { urls: [], resize(w: number, h: number) { fit(w, h); draw() }, ambient: reduced ? [] : ['breath'], probe: () => ({ ambientScale: ambientScale(now.current.telling, reduced), particles: 0 }), tick(dt: number) { t += dt; come = clamp(come + dt / SIT_S); now.current.look = clamp(now.current.look + dt / 1.1); say += ((now.current.telling ? 1 : 0) - say) * Math.min(1, dt * 8); draw() } }
  }, [me, reduced, speaks])
  return <div className={className} data-book-host={speaks ? group ?? undefined : 'listen'} style={{ position: 'relative', ...style }} aria-hidden="true"><PixiStage key={me} name="book-host" style={{ position: 'absolute', left: '-30%', top: `${(1 - ROOM) * 100}%`, width: '160%', height: `${ROOM * 100}%`, pointerEvents: 'none' }} build={build} reduced={reduced} paused={paused} onReady={onReady} /></div>
}
