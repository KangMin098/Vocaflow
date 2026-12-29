// apps/web/src/components/kids/papercut/motion/rig/sheet-buddy.ts
// 섬의 친구 — 몸짓마다 한 장씩 그린 낱장(쉬기 · 인사 · 기쁨 · 말하기 · 놀람)을 그물 한 장으로 휜다. 두 모습(처음 · 자란)이 같은 판에 앉아 있어 키의 차이는 그림 그대로다.
// 낱장 사이는 0.05초 먼저 기울고 0.1초에 걸쳐 돌아오며 잇는다. 귀 · 꼬리 · 잎처럼 바깥에 있는 것은 어디에 있든 늦게 따라온다(이름을 적지 않는다). 그리기 부름은 하나.
import type { Mesh, Texture } from 'pixi.js'
import type { SceneContext } from '../PixiStage'
import { Spring } from '../core'
import { buddyPose, buddyRig, type BuddyAct, type BuddyArt, type BuddyRig } from './buddy-rig'
import data from './sheet-buddies.json'
import moves from './sheet-moves.json'
import profiles from './moves/friends.json'
import { sheets } from './moves/sheets'

export const gait = (name: string) => profiles[name as keyof typeof profiles] ?? { step: 0.27, pace: 1, jump: 0.5, bend: false }
export type BuddyMove = 'sit' | 'sleep' | 'look-back' | 'prepare' | 'land' | 'air' | 'rest-blink'
const frames = { sit: 15, sleep: 16, 'look-back': 17, 'rest-blink': 18, prepare: 12, air: 13, land: 14 }

export type BuddyForm = 'a' | 'b'
/** 자세마다 판에서의 네모(x y w h)와 그림에서의 왼쪽 위. 여섯째는 감은 눈 조각(쉬는 그림 위에 얹는다) */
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
/** 걷기 둘 · 움츠림 · 공중 · 닿음을 따로 그린 판. 있는 친구만. 장면이 이 판을 함께 올렸을 때만 쓰고, 없으면 쉬는 그림을 휘어 잇는다 */
/** 64차 4B: 눈 감은 낱장(쉬는 몸짓과 같은 640² 상자 · public/kids/papercut/friend/<이름>/<a|b>-closed.webp). PLAY_FRIENDS 일 때만 깜박인다 — 꺼지면 지금과 같다 */
let blinkOn = false
export function setFriendBlink(on: boolean): void { blinkOn = on }
export const closedArt = (a: Pick<SheetArt, 'friend' | 'form'>): string => `/kids/papercut/friend/${a.friend}/${a.form}-closed.webp`
/** 깜박임: 쉬는 낱장에서만, 3~5초마다 0.13초. t 는 장면 시각(초) — 다음 깜박일 때를 돌려준다 */
export const BLINK_LEN = 0.13
export const nextBlinkAfter = (t: number, seed: number): number => t + 3 + (((seed * 9301 + Math.floor(t * 1000) * 49297) % 233280) / 233280) * 2

const GO = moves as unknown as Partial<Raw>
export function moveArt(name: string, form: BuddyForm = 'a'): SheetArt | null { const r = (GO[name] as Partial<Raw[string]> | undefined)?.[form]; return r ? { friend: name, form, sheet: sheets[name + '-' + form], size: [r[0], r[1]], frames: r[2] } : null }
/** 장면이 함께 올릴 움직임 판의 주소 */
export const moveUrls = (arts: readonly (AnyBuddy | null | undefined)[]): string[] => arts.flatMap(a => (a && isSheet(a) ? [moveArt(a.friend, a.form)?.sheet ?? []].flat() : []))
/** 그 섬의 친구 다섯(1~6) */
export const buddiesOf = (island: number): readonly BuddyName[] => BUDDY_ORDER.slice((island - 1) * 5, island * 5)

/** 오른쪽을 보고 그린 친구. 나머지는 왼쪽이거나 정면이다 */
const RIGHT: ReadonlySet<string> = new Set(['mip', 'dov', 'fen', 'fub', 'lod', 'kol', 'zig', 'mox', 'hev', 'jot', 'zun', 'pip-b', 'tug-b', 'rok-b', 'bix-b']), /** 걷는 그림이 왼쪽을 보는 것 */ WALKS_LEFT: ReadonlySet<string> = new Set(['tug-a'])
const seesRight = (a: SheetArt): boolean => RIGHT.has(a.friend) || RIGHT.has(`${a.friend}-${a.form}`)
const FOOT = [320, 590] as const, /** 처음 모습의 보통 키(화소) = 장면이 준 키 */ USUAL = 376, NX = 10, NY = 12, /** 감은 눈의 칸 */ LX = 4, LY = 2, SHUT = BLINK_LEN, LEAD = 0.05, EASE = 0.1, DT = 1 / 60
const AT: Readonly<Record<BuddyAct, number>> = { rest: 0, hello: 1, joy: 2, say: 3, grow: 0, wow: 4 }
/** 지금 넘겨 둘 낱장. 몸짓의 앞뒤(움츠림 · 가라앉음)는 쉬는 그림이 맡는다 */
export const frameAt = (a: BuddyAct, k: number): number => (a === 'rest' || k <= 0 || k >= 1 ? 0 : a === 'grow' ? (k < 0.3 ? 0 : k < 0.5 ? 4 : k < 0.9 ? 2 : 0) : k > (a === 'wow' ? 0.04 : 0.13) && k < 0.86 ? AT[a] : 0)
/** 움직임 판의 낱장(10 부터). 한 걸음은 키의 STEP 배, 떠오른 높이가 키의 ALOFT 배를 넘으면 공중 */
const WALK = 10, PREP = 12, AIR = 13, DOWN = 14, ALOFT = 0.12
const soft = (v: number) => { const k = Math.min(1, Math.max(0, v)); return k * k * (3 - 2 * k) }

export function sheetBuddy(PIXI: SceneContext['PIXI'], art0: SheetArt, sheet0: Texture, h: number, still = false): BuddyRig & { motion: (pose: BuddyMove | null) => void } {
  let request: BuddyMove | null = null
  const view = new PIXI.Container(), skin = new PIXI.Container(); view.addChild(skin); const k = h / USUAL, n = (NX + 1) * (NY + 1), rest = new Float32Array(n * 2), uv = new Float32Array(n * 2), pos = new Float32Array(n * 2), idx: number[] = []
  for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const a = j * (NX + 1) + i; idx.push(a, a + 1, a + NX + 1, a + 1, a + NX + 2, a + NX + 1) }
  let art = art0, sheet = sheet0, now = 0, next = -1, lead = 0, since = 9, act: BuddyAct = 'rest', at = 0, t = 0, high = 1, half = 1, mesh: Mesh | null = null, first = true, flip = 1; const from = { x: 0, y: 0 }, was = { x: 0, y: 0 }, gaze = { x: 0, y: 0, tx: 0, ty: 0 }, side = new Spring(0, { stiffness: 95, damping: 7 }), drop = new Spring(0, { stiffness: 120, damping: 8 })
  let go: SheetArt | null = null, way = 0;  const fetchGo = () => { const g = still ? null : moveArt(art.friend, art.form); go = g && PIXI.Assets.cache.has(g.sheet) ? g : null }; fetchGo()
  const cellOf = (i: number) => (i >= WALK && go ? go.frames[i - WALK] : art.frames[i])
  let hung = 0, faceTo = 0, far = 0, touch = 9, floor = NaN, speed = 0; const spot = { x: NaN, y: 0 }
  const crown = (i: number) => { const f = cellOf(i); return { x: (f[4] + f[2] / 2 - FOOT[0]) * k, y: (f[5] - FOOT[1]) * k } }
  const lay = (i: number) => {
    const own = i >= WALK && go ? go : art, skinOf = own === art ? sheet : PIXI.Assets.get<Texture>(own.sheet), [x, y, w, H, ox, oy] = cellOf(i); high = Math.max(1, (FOOT[1] - oy) * k); half = Math.max(1, (w / 2) * k)
    for (let j = 0, q = 0; j <= NY; j++) for (let c = 0; c <= NX; c++, q += 2) { rest[q] = (ox + (w * c) / NX - FOOT[0]) * k; rest[q + 1] = (oy + (H * j) / NY - FOOT[1]) * k; uv[q] = (x + (w * c) / NX) / own.size[0]; uv[q + 1] = (y + (H * j) / NY) / own.size[1] }
    if (!mesh) { mesh = new PIXI.Mesh({ geometry: new PIXI.MeshGeometry({ positions: pos, uvs: uv, indices: new Uint32Array(idx) }), texture: skinOf }); skin.addChild(mesh) } else { mesh.texture = skinOf; mesh.geometry.getBuffer('aUV').update() }
  }
  // 감은 눈: 쉬는 그림의 눈 둘레만 덮는 작은 그물. 몸과 똑같이 휘어 떨어지지 않는다
  const LN = (LX + 1) * (LY + 1), lr = new Float32Array(LN * 2), lu = new Float32Array(LN * 2), lp = new Float32Array(LN * 2), li: number[] = []; for (let j = 0; j < LY; j++) for (let i = 0; i < LX; i++) { const a = j * (LX + 1) + i; li.push(a, a + 1, a + LX + 1, a + 1, a + LX + 2, a + LX + 1) }
  let lid: Mesh | null = null, wink = 3 + ((art0.friend.charCodeAt(0) * 7 + art0.friend.charCodeAt(1) * 13) % 18) / 10
  const cover = () => {
    const f = art.frames[5]; if (!f) { if (lid) lid.visible = false; return } const [x, y, w, H, ox, oy] = f
    for (let j = 0, q = 0; j <= LY; j++) for (let c = 0; c <= LX; c++, q += 2) { lr[q] = (ox + (w * c) / LX - FOOT[0]) * k; lr[q + 1] = (oy + (H * j) / LY - FOOT[1]) * k; lu[q] = (x + (w * c) / LX) / art.size[0]; lu[q + 1] = (y + (H * j) / LY) / art.size[1] }
    if (!lid) { lid = new PIXI.Mesh({ geometry: new PIXI.MeshGeometry({ positions: lp, uvs: lu, indices: new Uint32Array(li) }), texture: sheet }); lid.visible = false; skin.addChild(lid) } else { lid.texture = sheet; lid.geometry.getBuffer('aUV').update() }
  }
  const draw = (dt: number) => {
    if (first) cover()
    // 장면이 몸을 옮기는 만큼: 걸으면 간 거리로 두 걸음 그림을 넘기고, 높이 뜨면 공중 그림, 닿으면 0.1초 받는 그림
    const M = view.parent?.label === 'mover' ? view.parent : view, X = M.x, Y = M.y, size = Math.max(1, h * Math.abs(M === view ? 1 : M.scale.y)), dx = Number.isNaN(spot.x) ? 0 : X - spot.x, jumpy = Math.abs(dx) > size * 0.6, move = jumpy ? 0 : dx; hung = Math.abs(Y - spot.y) < size * 0.004 ? hung + dt : 0; spot.x = X; spot.y = Y
    speed += ((dt > 0 ? Math.abs(move) / dt / size : 0) - speed) * 0.35; floor = Number.isNaN(floor) || first || jumpy ? Y : Math.max(Y, floor - size * 0.14 * DT); if (hung > 0.07) floor = Y /* 높이가 멎었으면 디딘 것이다(숨은 자리에서 더 높은 땅으로 나온 때) */; touch += dt; let want = frameAt(act, at), foot = 0
    let walking = 0
    const profile = gait(art.friend), STEP = profile.step
    if (!go && !still && speed > 0.22 && move && act === 'rest' && floor - Y < size * 0.02) {
      // 휘는 그림은 발 전체가 공중에 있을 때만 다음 디딤으로 옮긴다.
      far += Math.abs(move) / (size * STEP)
      walking = Math.sign(move)
      const step = far % 1
      foot = (0.25 - step + soft((step - 0.5) * 2)) * STEP * h * walking * flip
    }
    if (go) {
      if (floor - Y > size * (now === AIR ? 0.06 : ALOFT)) { want = AIR; touch = 0 } else if (touch < 0.1) want = DOWN
      else if (speed > 0.22 && act !== 'grow') { walking = Math.sign(move) || way; if (walking !== way) { way = walking; turn() } far += Math.abs(move) / size / STEP; want = WALK + (Math.floor(far) % 2); foot = (0.5 - (far % 1)) * STEP * h * Math.sign(move) * flip }
      else if (act === 'joy' && at > 0 && at < 0.13) want = PREP; else if (act === 'joy' && at > 0.8 && at < 0.9) want = DOWN
      if (!walking && way) { way = 0; turn() }
      if (request && go.frames[frames[request] - WALK]) want = frames[request]
      if (want !== now && next < 0 && (want >= WALK || now >= WALK) && !first) { now = want; lay(now); since = 9 }
    }
    if (first || still) { if (first || want !== now) { now = want; lay(now) } since = 9; next = -1 }
    else { since += dt; if (next >= 0) { lead += dt; if (lead >= LEAD) { const c = crown(now); from.x = c.x; from.y = c.y; now = next; next = -1; since = 0; lay(now) } } else if (want !== now && since > EASE) { next = want; lead = 0 } }
    const p = buddyPose(act, at, t, still), c = crown(now), to = next >= 0 ? crown(next) : null, a = to ? 0.4 * soft(lead / LEAD) : 0, b = since < EASE ? 0.45 * (1 - soft(since / EASE)) : 0, jx = to ? (to.x - c.x) * a : (from.x - c.x) * b, jy = to ? (to.y - c.y) * a : (from.y - c.y) * b
    const vx = first ? 0 : Math.max(-30, Math.min(30, move * flip)), vy = first || jumpy ? 0 : Math.max(-30, Math.min(30, Y + p.y * high - was.y)); was.x = X; was.y = Y + p.y * high; if (!still) { side.velocity -= vx * 7; drop.velocity -= vy * 6; side.step(DT); drop.step(DT) }
    gaze.x += (gaze.tx - gaze.x) * 0.2; gaze.y += (gaze.ty - gaze.y) * 0.2; const ring = since < 0.7 ? Math.sin(20 * since) * Math.exp(-6.5 * since) : 0, sy = p.sy * (1 - 0.03 * ring), sx = p.sx * (1 + 0.015 * ring)
    const phase = far % 1
    const lay2 = (rest: Float32Array, pos: Float32Array, n: number) => { for (let i = 0; i < n; i++) {
      const X0 = rest[i * 2], Y0 = rest[i * 2 + 1], v = Math.max(0, -Y0 / high), out = X0 / half, far = Math.max(0, Math.abs(out) - 0.55) / 0.45, tip = far * far * Math.min(1, v * 2.2), top = Math.max(0, v - 0.82) / 0.18
      let x = X0 * sx + (jx + gaze.x * 0.5) * v * v, y = Y0 * sy + jy * v + p.nod * high * 0.02 * Math.max(0, v - 0.4)
      const bend = p.bend * v * v, r = -y; x += r * Math.sin(bend * 0.72); y += X0 * Math.sin(bend) * v
      if (walking && profile.bend) x += Math.sin(far * Math.PI) * h * 0.048 * (1 - v)
      if (!go && walking) {
        const sole = 1 - soft((v - 0.06) / 0.55)
        x += foot * sole
        y -= Math.sin(Math.PI * Math.max(0, 2 * phase - 1)) * h * 0.064
      } else if (foot) x += foot * (1 - v) * (1 - v) /* 디딘 발은 땅에 붙고 몸이 지나간다 */
      x += side.value * (0.5 * tip + 0.35 * top) + (still ? 0 : Math.sin(t * 2.2 + out) * high * 0.006 * (tip + top)); y += drop.value * 0.5 * tip - p.wag * Math.sign(out) * high * 0.05 * tip
      pos[i * 2] = x + p.x * high; pos[i * 2 + 1] = y + p.y * high
    } }
    lay2(rest, pos, n); if (lid) { if (t > wink + SHUT) wink = nextBlinkAfter(t, art.friend.charCodeAt(0)); lid.visible = blinkOn && !still && now === 0 && next < 0 && since > EASE && t >= wink && !!art.frames[5]; if (lid.visible) { lay2(lr, lp, LN); lid.geometry.getBuffer('aPosition').update() } }
    mesh!.geometry.getBuffer('aPosition').update(); first = false
  }
  const turn = () => { flip = way && go ? ((way > 0) !== WALKS_LEFT.has(`${art.friend}-${art.form}`) ? 1 : -1) : faceTo ? ((faceTo > 0) === seesRight(art) ? 1 : -1) : 1; skin.scale.x = flip }
  draw(0)
  return { view, motion(pose) { request = pose }, points: () => n, act(a, v) { act = a; at = v }, look(x, y) { gaze.tx = x * flip; gaze.ty = y }, toward(d) { faceTo = d; turn() }, tick(dt) { t += dt; draw(Math.min(dt, 0.05)) }, become(a, s) { if (!isSheet(a)) return; art = a; sheet = s; request = null; now = 0; next = -1; fetchGo(); way = 0; turn(); first = true; draw(0) } }
}
/** 어떤 친구든: 낱장이면 sheetBuddy, 한 장짜리면 buddyRig */
export const anyBuddy = (PIXI: SceneContext['PIXI'], art: AnyBuddy, sheet: Texture, h: number, still = false): BuddyRig => (isSheet(art) ? sheetBuddy(PIXI, art, sheet, h, still) : buddyRig(PIXI, art, sheet, h, still))
