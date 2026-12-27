// apps/web/src/components/kids/papercut/motion/rig/friend-rig.ts
// 섬 친구 — 연필 고슴도치(섬 2) · 메아리 개구리(섬 3) · 우편 다람쥐(섬 4) · 차장 펭귄(섬 5) · 이야기 부엉이(섬 6). 핍 곁에서 보고, 끄덕이고, 같이 기뻐한다.
// 조각은 그래픽 세션의 원화다(art-src/game/friends/make_friends.py). 개구리와 부엉이는 scripts/play-world/grow/make_owl_frog.py 가 통과한 원화에서 모았다. 섬 1 은 핍 혼자이고, 건네주는 일만 나팔새가 한다(grow).
import type { Container, Texture } from 'pixi.js'
import type { SceneContext } from '../PixiStage'
import friends from './friends.json'
import { buildJoints, type RigData } from './joints'

export type FriendName = keyof typeof friends
export const FRIENDS = friends as unknown as Record<FriendName, RigData & { frames: Record<string, { x: number; y: number; w: number; h: number }> }>
const BY_ISLAND: Readonly<Record<number, FriendName>> = { 2: 'hedgehog', 3: 'frog', 4: 'squirrel', 5: 'penguin', 6: 'owl' }
export const friendOf = (island: number): FriendName | null => BY_ISLAND[island] ?? null
export const friendArt = (name: FriendName): string => `/kids/papercut/friends/${name}-atlas.webp`
/** 장면에 넘기는 값: 누구인지와 그 그림의 주소 */
export type FriendInput = { name: FriendName; atlas: string }

/** 눈을 감았는가: 서너 초마다 한 번 짧게 */
export const blinking = (t: number) => t % 3.4 > 3.24
export type Friend = {
  view: Container
  /** clock 초 · joy 기쁨 0~1(팔을 들고 뛴다) · nod 끄덕임 0~1 · look 고개가 기우는 쪽 -1~1 · still 움직임 줄이기 */
  pose: (clock: number, p?: { joy?: number; nod?: number; look?: number; still?: boolean }) => void
}
/** h = 장면 단위 키. view 의 원점은 두 발 사이 땅 */
export function friendRig(PIXI: SceneContext['PIXI'], name: FriendName, sheet: Texture, h: number): Friend {
  const data = FRIENDS[name], view = new PIXI.Container(), middle = data.parts.body.joint[0]
  const j = buildJoints(PIXI, data, n => { const f = data.frames[n], s = new PIXI.Sprite(new PIXI.Texture({ source: sheet.source, frame: new PIXI.Rectangle(f.x, f.y, f.w, f.h) })); s.anchor.set(0.5); return s }, middle), J = j.joint
  view.scale.set(h / data.height); view.addChild(j.root)
  const show = (n: string, on: boolean) => { if (J[n]) J[n].visible = on }
  return {
    view,
    pose(clock, { joy = 0, nod = 0, look = 0, still = false } = {}) {
      j.reset(); const b = still ? 0 : Math.sin(clock * 2.1), shut = !still && joy < 0.3 && blinking(clock), flap = still ? 0 : Math.sin(clock * 10)
      show('eyes-closed', shut); show('eyes-open', !shut); show('mouth-open', joy > 0.4); show('mouth-closed', joy <= 0.4)
      J.head.rotation = 0.02 * b + 0.09 * look + 0.05 * joy * flap; J.head.y += 26 * nod
      if (J.tail) J.tail.rotation = 0.05 * b + 0.1 * joy * flap
      if (J.cap) J.cap.y -= 60 * joy * Math.abs(flap) * 0.6
      for (const [s, d] of [['l', 1], ['r', -1]] as const) {
        const wing = J[`wing-${s}`], arm = J[`arm-upper-${s}`]
        if (wing) wing.rotation = d * (0.05 * b + joy * (1.05 + 0.3 * flap))
        if (arm) { arm.rotation = d * (0.04 * b + 1.5 * joy); J[`arm-lower-${s}`].rotation = d * joy * (0.55 + 0.35 * flap) }
      }
    },
  }
}
