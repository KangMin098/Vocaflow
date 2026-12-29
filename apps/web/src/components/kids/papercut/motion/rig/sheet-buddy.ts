// apps/web/src/components/kids/papercut/motion/rig/sheet-buddy.ts
// 섬의 친구 — 몸짓마다 한 장씩 그린 낱장(쉬기 · 인사 · 기쁨 · 말하기 · 놀람)을 그물 한 장으로 휜다. 두 모습(처음 · 자란)이 같은 판에 앉아 있어 키의 차이는 그림 그대로다.
// 낱장 사이는 0.05초 먼저 기울고 0.1초에 걸쳐 돌아오며 잇는다. 귀 · 꼬리 · 잎처럼 바깥에 있는 것은 어디에 있든 늦게 따라온다(이름을 적지 않는다). 그리기 부름은 하나.
import type { Mesh, Texture } from 'pixi.js'
import type { SceneContext } from '../PixiStage'
import { Spring } from '../core'
import { buddyPose, buddyRig, type BuddyAct, type BuddyArt, type BuddyRig } from './buddy-rig'
import data from './sheet-buddies.json'

export type BuddyForm = 'a' | 'b'
/** 자세마다 판에서의 네모(x y w h)와 그림에서의 왼쪽 위 */
export type SheetArt = { friend: string; form: BuddyForm; sheet: string; size: readonly [number, number]; frames: readonly (readonly number[])[] }
export type AnyBuddy = BuddyArt | SheetArt
export const isSheet = (a: AnyBuddy): a is SheetArt => 'friend' in a
type Raw = Record<string, Record<BuddyForm, [number, number, number[][]]>>
const ALL = data as unknown as Raw
/** 만나는 차례(레벨마다 하나). 이름이 곧 그림의 이름이다 */
export const BUDDY_ORDER = ['pip', 'tug', 'mip', 'tav', 'dov', 'fen', 'gub', 'mub', 'rup', 'nok', 'zig', 'fub', 'bim', 'teb', 'vun', 'bix', 'rok', 'hev', 'lod', 'mox', 'kol', 'jot', 'zun', 'tob', 'wem', 'ren', 'lum', 'vox', 'wim', 'gav'] as const
export type BuddyName = (typeof BUDDY_ORDER)[number]
/** 그 친구의 그림. 아직 그리지 않았으면 null */
export function sheetArt(name: string, form: BuddyForm = 'a'): SheetArt | null { const r = ALL[name]?.[form]; return r ? { friend: name, form, sheet: `/kids/papercut/anime/friend/${name}-${form}.webp`, size: [r[0], r[1]], frames: r[2] } : null }
/** 64차 4B: 눈 감은 낱장(쉬는 몸짓과 같은 640² 상자 · public/kids/papercut/friend/<이름>/<a|b>-closed.webp). PLAY_FRIENDS 일 때만 깜박인다 — 꺼지면 지금과 같다 */
let blinkOn = false
export function setFriendBlink(on: boolean): void { blinkOn = on }
export const closedArt = (a: Pick<SheetArt, 'friend' | 'form'>): string => `/kids/papercut/friend/${a.friend}/${a.form}-closed.webp`
/** 깜박임: 쉬는 낱장에서만, 2.8~5초마다 0.13초. t 는 장면 시각(초) — 다음 깜박일 때를 돌려준다 */
export const BLINK_LEN = 0.13
export const nextBlinkAfter = (t: number, seed: number): number => t + 2.8 + (((seed * 9301 + Math.floor(t * 1000) * 49297) % 233280) / 233280) * 2.2
/** 그 섬의 친구 다섯(1~6) */
export const buddiesOf = (island: number): readonly BuddyName[] => BUDDY_ORDER.slice((island - 1) * 5, island * 5)

/** 오른쪽을 보고 그린 친구. 나머지는 왼쪽이거나 정면이다 */
const RIGHT: ReadonlySet<string> = new Set(['mip', 'fen', 'zig', 'mox', 'hev', 'jot', 'zun'])
const FOOT = [320, 590] as const, /** 처음 모습의 보통 키(화소) = 장면이 준 키 */ USUAL = 376, NX = 10, NY = 12, LEAD = 0.05, EASE = 0.1, DT = 1 / 60
const AT: Readonly<Record<BuddyAct, number>> = { rest: 0, hello: 1, joy: 2, say: 3, grow: 0, wow: 4 }
/** 지금 넘겨 둘 낱장. 몸짓의 앞뒤(움츠림 · 가라앉음)는 쉬는 그림이 맡는다 */
export const frameAt = (a: BuddyAct, k: number): number => (a === 'rest' || k <= 0 || k >= 1 ? 0 : a === 'grow' ? (k < 0.3 ? 0 : k < 0.5 ? 4 : k < 0.9 ? 2 : 0) : k > (a === 'wow' ? 0.04 : 0.13) && k < 0.86 ? AT[a] : 0)
const soft = (v: number) => { const k = Math.min(1, Math.max(0, v)); return k * k * (3 - 2 * k) }

export function sheetBuddy(PIXI: SceneContext['PIXI'], art0: SheetArt, sheet0: Texture, h: number, still = false): BuddyRig {
  const view = new PIXI.Container(), skin = new PIXI.Container(); view.addChild(skin); const k = h / USUAL, n = (NX + 1) * (NY + 1), rest = new Float32Array(n * 2), uv = new Float32Array(n * 2), pos = new Float32Array(n * 2), idx: number[] = []
  for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const a = j * (NX + 1) + i; idx.push(a, a + 1, a + NX + 1, a + 1, a + NX + 2, a + NX + 1) }
  let art = art0, sheet = sheet0, now = 0, next = -1, lead = 0, since = 9, act: BuddyAct = 'rest', at = 0, t = 0, high = 1, half = 1, mesh: Mesh | null = null, first = true, flip = 1, blinkTex: Texture | null = null, shut = false, blinkAt = 0, seed = 1; const from = { x: 0, y: 0 }, was = { x: 0, y: 0 }, gaze = { x: 0, y: 0, tx: 0, ty: 0 }, side = new Spring(0, { stiffness: 95, damping: 7 }), drop = new Spring(0, { stiffness: 120, damping: 8 })
  const loadBlink = () => { blinkTex = null; if (!blinkOn || still) return; const want = art; seed = art.friend.length + (art.form === 'b' ? 7 : 0); blinkAt = nextBlinkAfter(0, seed); void PIXI.Assets.load<Texture>(closedArt(art)).then(tx => { if (art === want) blinkTex = tx }, () => undefined) }
  const eyes = (close: boolean) => {
    if (close === shut || !mesh) return
    shut = close
    if (!close || !blinkTex) { lay(now); return }
    const [, , w, H, ox, oy] = art.frames[0], tw = blinkTex.width || 640, th = blinkTex.height || 640
    for (let j = 0, q = 0; j <= NY; j++) for (let c = 0; c <= NX; c++, q += 2) { uv[q] = (ox + (w * c) / NX) / tw; uv[q + 1] = (oy + (H * j) / NY) / th }
    mesh.texture = blinkTex; mesh.geometry.getBuffer('aUV').update()
  }
  const crown = (i: number) => { const f = art.frames[i]; return { x: (f[4] + f[2] / 2 - FOOT[0]) * k, y: (f[5] - FOOT[1]) * k } }
  const lay = (i: number) => {
    shut = false; const [x, y, w, H, ox, oy] = art.frames[i]; high = Math.max(1, (FOOT[1] - oy) * k); half = Math.max(1, (w / 2) * k)
    for (let j = 0, q = 0; j <= NY; j++) for (let c = 0; c <= NX; c++, q += 2) { rest[q] = (ox + (w * c) / NX - FOOT[0]) * k; rest[q + 1] = (oy + (H * j) / NY - FOOT[1]) * k; uv[q] = (x + (w * c) / NX) / art.size[0]; uv[q + 1] = (y + (H * j) / NY) / art.size[1] }
    if (!mesh) { mesh = new PIXI.Mesh({ geometry: new PIXI.MeshGeometry({ positions: pos, uvs: uv, indices: new Uint32Array(idx) }), texture: sheet }); skin.addChild(mesh) } else { mesh.texture = sheet; mesh.geometry.getBuffer('aUV').update() }
  }
  const draw = (dt: number) => {
    const want = frameAt(act, at)
    if (first || still) { if (first || want !== now) { now = want; lay(now) } since = 9; next = -1 }
    else { since += dt; if (next >= 0) { lead += dt; if (lead >= LEAD) { const c = crown(now); from.x = c.x; from.y = c.y; now = next; next = -1; since = 0; lay(now) } } else if (want !== now && since > EASE) { next = want; lead = 0 } }
    if (blinkTex) { const open = act !== 'rest' || now !== 0 || next >= 0 || since < EASE; if (open) { if (shut) eyes(false); if (t > blinkAt) blinkAt = nextBlinkAfter(t, seed) } else if (t >= blinkAt + BLINK_LEN) { eyes(false); blinkAt = nextBlinkAfter(t, seed) } else eyes(t >= blinkAt) }
    const p = buddyPose(act, at, t, still), c = crown(now), to = next >= 0 ? crown(next) : null, a = to ? 0.4 * soft(lead / LEAD) : 0, b = since < EASE ? 0.45 * (1 - soft(since / EASE)) : 0, jx = to ? (to.x - c.x) * a : (from.x - c.x) * b, jy = to ? (to.y - c.y) * a : (from.y - c.y) * b
    const vx = first ? 0 : Math.max(-30, Math.min(30, (view.x - was.x) * flip)), vy = first ? 0 : Math.max(-30, Math.min(30, view.y + p.y * high - was.y)); was.x = view.x; was.y = view.y + p.y * high; if (!still) { side.velocity -= vx * 7; drop.velocity -= vy * 6; side.step(DT); drop.step(DT) }
    gaze.x += (gaze.tx - gaze.x) * 0.2; gaze.y += (gaze.ty - gaze.y) * 0.2; const ring = since < 0.7 ? Math.sin(20 * since) * Math.exp(-6.5 * since) : 0, sy = p.sy * (1 - 0.03 * ring), sx = p.sx * (1 + 0.015 * ring)
    for (let i = 0; i < n; i++) {
      const X0 = rest[i * 2], Y0 = rest[i * 2 + 1], v = Math.max(0, -Y0 / high), out = X0 / half, far = Math.max(0, Math.abs(out) - 0.55) / 0.45, tip = far * far * Math.min(1, v * 2.2), top = Math.max(0, v - 0.82) / 0.18
      let x = X0 * sx + (jx + gaze.x * 0.5) * v * v, y = Y0 * sy + jy * v + p.nod * high * 0.02 * Math.max(0, v - 0.4)
      const bend = p.bend * v * v, r = -y; x += r * Math.sin(bend * 0.72); y += X0 * Math.sin(bend) * v
      x += side.value * (0.5 * tip + 0.35 * top) + (still ? 0 : Math.sin(t * 2.2 + out) * high * 0.006 * (tip + top)); y += drop.value * 0.5 * tip - p.wag * Math.sign(out) * high * 0.05 * tip
      pos[i * 2] = x + p.x * high; pos[i * 2 + 1] = y + p.y * high
    }
    mesh!.geometry.getBuffer('aPosition').update(); first = false
  }
  draw(0); loadBlink()
  return { view, points: () => n, act(a, v) { act = a; at = v }, look(x, y) { gaze.tx = x * flip; gaze.ty = y }, toward(d) { flip = (d > 0) === RIGHT.has(art.friend) ? 1 : -1; skin.scale.x = flip }, tick(dt) { t += dt; draw(Math.min(dt, 0.05)) }, become(a, s) { if (!isSheet(a)) return; art = a; sheet = s; first = true; draw(0); loadBlink() } }
}
/** 어떤 친구든: 낱장이면 sheetBuddy, 한 장짜리면 buddyRig */
export const anyBuddy = (PIXI: SceneContext['PIXI'], art: AnyBuddy, sheet: Texture, h: number, still = false): BuddyRig => (isSheet(art) ? sheetBuddy(PIXI, art, sheet, h, still) : buddyRig(PIXI, art, sheet, h, still))
