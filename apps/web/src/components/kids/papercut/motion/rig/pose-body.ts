// apps/web/src/components/kids/papercut/motion/rig/pose-body.ts
// 자세 살 — 자세마다 따로 그린 그림을 넘긴다. 장면은 지금처럼 보이지 않는 관절만 돌리고, 여기서 그 관절에 가장 가까운 그림을 고른다. 그래서 장면을 고치지 않는다.
// 넘기는 사이는 짧게 휘어 잇는다: 앞 그림의 머리가 뒤 그림 쪽으로 먼저 가고(0.05초), 뒤 그림이 거기서 시작해 제자리로 온다(0.12초).
// 그림 사이의 작은 움직임(손을 흔듦 · 고개 · 숨 · 머리카락과 가방의 늦음)은 그물 한 장이 맡는다. 그리기 부름은 하나에서 셋.
import type { Container, Mesh, Sprite, Texture } from 'pixi.js'
import type { SceneContext } from '../PixiStage'
import type { Body } from '../grow/stages'
import { Spring } from '../core'
import type { Pin } from './layered-art'
import type { MeshBody, SkinMood } from './mesh-body'
import { BAG_AT, goodUrl, outfitNow, spotsOf, watchOutfit } from './goods'

type Cell = { frame: readonly [number, number, number, number]; /** 판에서의 자리 */ at: Pin }
export type PoseArt = {
  sheet: string; /** 묶음 그림이 판보다 작게 줄어 있는 몫(1 = 그대로) */ density?: number; /** 점의 이름은 층 그림과 같다. 정면으로 선 그림에서 찍는다(비례를 여기서 잰다) */ pins: Readonly<Record<string, Pin>>; skull: { top: number; bottom: number }
  /** 발밑 */ foot: Pin
  /** 눈에서 입까지(화소). 머리의 크기를 여기서 안다: 등신이 달라도 목과 머리카락의 자리가 맞는다 */ face?: number
  /** 자세마다: 머리 가운데, 손, 늦게 따라올 곳(가방 · 옷자락), 그려 둔 입이 벌어졌나 */
  poses: Readonly<Record<string, Cell & { head: Pin; hands?: { l?: Pin; r?: Pin }; loose?: readonly Pin[]; open?: boolean }>>
  /** <자세>-blink · -smile · -round · -open */ patches: Readonly<Record<string, Cell>>
}
export const isPosed = (a: unknown): a is PoseArt => !!a && typeof a === 'object' && 'poses' in a

/** 관절에서 읽은 몸짓. 손은 어깨에서 잰 (바깥, 아래), 팔 길이 = 1 */
export type Read = { l: Pin; r: Pin; /** 두 무릎을 굽힌 만큼 */ crouch: number; /** 다리를 앞으로 편 만큼(앉기) */ sit: number; /** 걸음: 부호가 앞에 나온 다리 */ stride: number; nod: number; turn: number; /** 손을 가리키는 모양으로 쥐었나 */ point?: boolean }
type Like = { l?: Pin; r?: Pin; crouch?: number; sit?: number; stride?: number; nod?: number }
/** 그림마다 닮은 몸짓. 없는 자세는 있는 것 가운데 가까운 것이 대신한다 */
const LIKE: Readonly<Record<string, readonly Like[]>> = {
  idle: [{}], front: [{}], curious: [{ nod: 1 }, { r: [-0.35, 0.05], nod: 0.6 }],
  wave: [{ r: [0.65, -0.72], l: [0.5, 0.75] }, { r: [0.95, -0.25], l: [0.35, 0.9] }], greet: [{ r: [0.72, 0.45] }], talk: [{ r: [0.85, 0.2], l: [0.55, 0.75] }], point: [{ r: [1, -0.05], l: [0.2, 0.9] }, { r: [0.95, -0.3], l: [0.1, 0.4] }],
  listen: [{ l: [0.1, -0.3], nod: 0.6 }], read: [{ l: [-0.12, 0.45], r: [-0.12, 0.45] }], joy: [{ l: [0.6, -0.7], r: [0.6, -0.7] }, { l: [0.9, -0.3], r: [0.9, -0.3] }],
  prepare: [{ crouch: 1 }], land: [{ crouch: 1.35, r: [0.9, 0.1] }], air: [{ l: [0.8, -0.4], r: [0.8, -0.4], crouch: 0.8 }], sit: [{ sit: 1, l: [0, 0.7], r: [0, 0.7] }],
  'walk-a': [{ stride: 1, r: [0.6, 0.6] }], 'walk-b': [{ stride: -1, l: [0.6, 0.6] }],
  // 둘째 묶음은 장면이 부를 때만 나온다. 관절이 비슷하다고 끼어들지 않는다
  'look-back': [{}], 'page-turn': [{ l: [-0.12, 0.45], r: [-0.12, 0.45] }], surprise: [{ l: [0.6, -0.1], r: [0.6, -0.1] }], think: [{ r: [-0.2, 0.05] }], carry: [{ r: [0.6, 0.4], l: [0.1, 0.4] }], sleepy: [{}],}
const ASKED = new Set(['read', 'look-back', 'page-turn', 'surprise', 'think', 'carry', 'sleepy'])
/** 팔이 크게 오가는 두 자세 사이에 한 장(0.07초)을 끼운다. 좌우를 뒤집을 때는 정면을 지난다: 가방과 앞머리가 한 번에 건너뛰지 않는다 */
const HALF: Readonly<Record<string, string>> = { 'idle>joy': 'greet', 'joy>idle': 'greet', 'front>joy': 'greet', 'joy>front': 'greet', 'idle>wave': 'greet', 'wave>idle': 'greet', 'front>wave': 'greet', 'wave>front': 'greet', 'joy>talk': 'greet', 'talk>joy': 'greet', 'point>joy': 'greet', 'joy>point': 'greet', 'idle>point': 'talk', 'point>idle': 'talk', 'curious>joy': 'greet', 'joy>curious': 'greet', 'air>idle': 'land', 'air>front': 'land', 'air>wave': 'land', 'air>curious': 'land', 'air>joy': 'land', 'land>idle': 'prepare', 'land>front': 'prepare', 'land>joy': 'greet', 'idle>air': 'prepare', 'front>air': 'prepare' }
const LEGS = new Set(['walk-a', 'walk-b', 'run-a', 'run-b', 'air', 'prepare', 'land', 'sit'])
export function between(now: { name: string; flip: boolean }, to: { name: string; flip: boolean }, have: (n: string) => boolean): { name: string; flip: boolean } | null {
  if (now.flip !== to.flip && now.name !== 'front' && to.name !== 'front' && !LEGS.has(now.name) && !LEGS.has(to.name) && have('front')) return { name: 'front', flip: to.flip }
  const h = HALF[`${now.name}>${to.name}`]; return h && have(h) ? { name: h, flip: to.flip } : null
}
/** 한 걸음의 길이(키의 몫)와 달리기로 바꾸는 빠르기(키 / 초) */
export const STRIDE = { walk: 0.36, run: 0.86, runAt: 1.75, /** 달리는 한 걸음에서 발이 땅에 붙어 있는 몫 */ ground: 0.42 } as const
/** 걸음의 셈: 디딘 발은 땅에 붙고 몸만 지나간다. gone 은 이 걸음을 디딘 뒤 간 거리(걸음 길이의 몫 0~1). shift 는 발을 몸보다 앞(+)·뒤(-)로 옮길 만큼(걸음 길이의 몫) */
export function tread(gone: number, run: boolean): { shift: number; lift: number; pushing: boolean } {
  const u = Math.min(1, Math.max(0, gone)); if (!run) return { shift: 0.5 - u, lift: Math.sin(Math.PI * u), pushing: true }
  const g = STRIDE.ground; return u < g ? { shift: g / 2 - u, lift: 0, pushing: true } : { shift: 0, lift: Math.sin((Math.PI * (u - g)) / (1 - g)), pushing: false }
}
export type Chosen = { name: string; flip: boolean; /** 왼손 · 오른손을 바꿔 맞췄나 */ swap: boolean }
const DOWN: Pin = [0.28, 0.95], sq = (a: Pin, b: Pin) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2
/** 몸짓에 가장 가까운 그림과 뒤집을지. now 는 지금 그림: 조금 나은 것으로는 바꾸지 않는다(깜박거리지 않게) */
export function choosePose(q: Read, have: (n: string) => boolean, now: Chosen | null = null, /** 장면이 뜻한 자세 */ meant: string | null = null): Chosen & { cost: number; held: number } {
  let best = { name: 'idle', flip: false, swap: false, cost: Infinity }, held = Infinity
  for (const [name, likes] of Object.entries(LIKE)) if (have(name)) for (const swap of [false, true]) for (const k of likes) {
    // 어느 손이든 같은 그림이다. 고개가 한쪽을 보면 그쪽을 보는 그림으로 서고(왼손으로 해도), 정면이면 서 있던 쪽 그대로다
    const flip = q.turn > 0.2 ? false : q.turn < -0.2 ? true : now ? now.flip : false, L = swap ? k.r : k.l, R = swap ? k.l : k.r, st = (k.stride ?? 0) * (swap ? -1 : 1)
    const arms = q.stride ? 0.25 : 1; /* 걸을 때 팔은 다리를 따라 흔들릴 뿐이다 */ let c = arms * (sq(q.l, L ?? DOWN) + sq(q.r, R ?? DOWN)) + 1.6 * (q.crouch - (k.crouch ?? 0)) ** 2 + 3 * (q.sit - (k.sit ?? 0)) ** 2 + 1.6 * (q.stride - st) ** 2 + 0.3 * (Math.min(1, Math.abs(q.nod)) - (k.nod ?? 0)) ** 2
    c += swap ? (k.stride ? 3 : 0.12) : 0; /* 왼발 · 오른발은 저마다 그린 그림이 있다 */ if (now && now.flip !== flip) c += 0.15; if (name === 'front') c += 0.02 + 0.5 * Math.abs(q.turn)
    if (name === 'curious') c += 0.1; if (name === 'talk') c += 0.2; if (name === 'point') c += q.point ? -0.5 : 0.4; /* 팔을 올리는 도중에 가리키는 그림이 끼지 않게 */ if (name === 'listen') c += 0.5; if (ASKED.has(name)) c += 9; /* 책은 책을 읽을 때만 */ if (name === meant) c -= 12; if (name === 'idle') c += 0.05 * (1 - Math.min(1, 3 * Math.abs(q.turn))); if (now && now.name === name && now.flip === flip) held = Math.min(held, c)
    if (c < best.cost) best = { name, flip, swap, cost: c }
  }
  return { ...best, held }
}
/** 두 마디 팔의 손 자리. up · low 는 관절의 각, d 는 왼쪽 1 · 오른쪽 -1 */
export const handOf = (up: number, low: number, d: 1 | -1): Pin => { const a = d * up + 0.25, b = a + d * low; return [0.5 * (Math.sin(a) + Math.sin(b)), 0.5 * (Math.cos(a) + Math.cos(b))] }
const soft = (a: number, b: number, v: number) => { const k = Math.min(1, Math.max(0, (v - a) / (b - a))); return k * k * (3 - 2 * k) }, cap = (v: number, m: number) => Math.min(m, Math.max(-m, v)), DT = 1 / 60
const NX = 12, NY = 16, SHOULDER = 180
export const POSE_LEAD = 0.05, POSE_EASE = 0.1, POSE_HOLD = 0.14

export function poseBody(PIXI: SceneContext['PIXI'], art: PoseArt, sheet: Texture, rig: { root: Container; view: Container; joint: (n: string) => Container; body: Body; still: boolean; /** 앉을 때 장면이 몸을 내리는 만큼. 앉은 그림은 이미 바닥에 닿아 있어 그만큼 올려 준다 */ seat: () => number; /** 관절의 쉬는 자리(제 부모 안에서) */ rest: (n: string) => { x: number; y: number } }): MeshBody & { pose: () => string } {
  const box = new PIXI.Container(); box.label = 'own'; box.sortableChildren = true; box.zIndex = -1; /* 머리에 쓴 것 · 손에 든 것은 관절에 매달려 그림보다 앞에 온다 */ rig.root.addChild(box); const J = rig.joint, W = sheet.source.width, H_ = sheet.source.height
  const P = art.pins, k = SHOULDER / Math.max(1, (P['shoulder-r'][0] - P['shoulder-l'][0]) / 2), [fx, fy] = art.foot, tall = fy - (P.crown?.[1] ?? art.skull.top), hs = art.face ? art.face * 13.2 : tall /* 머리의 크기로 잰 자 */
  type Skin = { mesh: Mesh; pos: Float32Array; rest: Float32Array }
  const made = new Map<string, Skin>(), sew = (id: string, c: Cell, nx: number, ny: number): Skin => {
    const had = made.get(id); if (had) return had
    const n = (nx + 1) * (ny + 1), rest = new Float32Array(n * 2), uv = new Float32Array(n * 2), idx: number[] = [], [x, y, w, h] = c.frame, den = art.density ?? 1
    for (let j = 0, i2 = 0; j <= ny; j++) for (let i = 0; i <= nx; i++, i2 += 2) { rest[i2] = c.at[0] + (w * i) / nx / den; rest[i2 + 1] = c.at[1] + (h * j) / ny / den; uv[i2] = (x + (w * i) / nx) / W; uv[i2 + 1] = (y + (h * j) / ny) / H_; if (i < nx && j < ny) { const a = j * (nx + 1) + i; idx.push(a, a + 1, a + nx + 1, a + 1, a + nx + 2, a + nx + 1) } }
    const pos = new Float32Array(rest), mesh = new PIXI.Mesh({ geometry: new PIXI.MeshGeometry({ positions: pos, uvs: uv, indices: new Uint32Array(idx) }), texture: new PIXI.Texture({ source: sheet.source }) }); mesh.label = 'own'; mesh.visible = false; box.addChild(mesh); const s = { mesh, pos, rest }; made.set(id, s); return s
  }
  const has = (n: string) => !!art.poses[n], mood: SkinMood = { open: true, happy: false, half: false, dx: 0, dy: 0, size: 1, mouth: 'smile', lift: 0, tilt: 0, skew: 0, turn: 0 }
  const start = has('idle') ? 'idle' : has('front') ? 'front' : Object.keys(art.poses)[0]
  const aim = { l: false, r: false }
  let now: Chosen = { name: start, flip: false, swap: false }, next: Chosen | null = null, from: Pin = [0, 0], since = 9, lead = 0, meant: string | null = null, awake = false, dirty = true, first = true, clock = 0, openFor = 0, blink = 3.69, wasX = 0, wasY = 0
  const hair = new Spring(0, { stiffness: 90, damping: 7 }), drop = new Spring(0, { stiffness: 110, damping: 8 })
  const headOf = (p: { name: string; flip: boolean }): Pin => { const h = art.poses[p.name].head; return [p.flip ? 2 * fx - h[0] : h[0], h[1]] }
  const was = { stride: 0 }, read = (): Read => {
    const ul = J('leg-upper-l').rotation, ur = J('leg-upper-r').rotation, ll = J('leg-lower-l').rotation, lr = J('leg-lower-r').rotation, both = Math.min(ul, -ur), knees = Math.min(-ll, lr)
    // 걸음은 두 정강이가 같은 쪽으로 꺾이고, 앉기 · 웅크리기는 서로 반대로 꺾인다. 정강이가 곧은 채 다리만 벌어지면 뛰어오른 것이다
    const going = ll * lr >= 0 && Math.abs(ll) + Math.abs(lr) > 0.12, walk = !going ? 0 : Math.abs(ul - ur) > 0.18 ? Math.sign(ul - ur) : was.stride /* 두 다리가 엇갈리는 순간에 멈춰 선 그림이 끼지 않게 */, folded = Math.min(J('leg-upper-l').scale.y, J('leg-upper-r').scale.y) < 0.75 /* 걸상에 앉아 다리를 드리움 */, sit = folded || (!walk && both > 0.95 && ll * lr < 0) ? 1 : 0, crouch = walk || sit ? 0 : both > 0.8 ? 0.9 : Math.max(0, Math.min(1.35, Math.min(both / 0.5, Math.max(knees, 0) / 0.6)))
    was.stride = walk; return { l: handOf(J('arm-upper-l').rotation, J('arm-lower-l').rotation, 1), r: handOf(J('arm-upper-r').rotation, J('arm-lower-r').rotation, -1), crouch, sit, stride: walk, nod: J('head').rotation / 0.2, turn: mood.turn, point: aim.l || aim.r }
  }
  // 단 것들: 그림을 휘는 셈에 점 하나를 태워 자리를 얻는다. 열쇠고리와 배지는 추처럼 늦게 흔들린다
  const spots = spotsOf(art), bits: { s: Sprite; what: 'hat' | 'scarf' | 'bag'; i: number; key: boolean; a: number; v: number; x: number; y: number; on: boolean }[] = [], one = { rest: [0, 0], pos: new Float32Array(2) }; let asked = 0, dead = false
  const goods = () => {
    if (!spots) return; const o = outfitNow(), my = ++asked, want = [...(o.scarf ? [['scarf', o.scarf, 0] as const] : []), ...o.bag.map((id, i) => ['bag', id, i] as const), ...(o.hat ? [['hat', o.hat, 0] as const] : [])]
    const put = () => { if (dead || my !== asked) return; for (const b of bits.splice(0)) b.s.destroy(); for (const [what, id, i] of want) { const t = PIXI.Assets.get<Texture>(goodUrl(id)); if (!t) continue; if (!t.source.autoGenerateMipmaps) { t.source.autoGenerateMipmaps = true; t.source.updateMipmaps() } /* 아주 작게 그린다 */ const s = new PIXI.Sprite(t), key = id.endsWith('-keyring'); s.label = 'own'; s.zIndex = what === 'bag' ? 5 + i : what === 'scarf' ? 4 : 9; s.anchor.set(0.5, what === 'hat' ? 0.56 : what === 'scarf' ? 0.06 : key ? 0.06 : 0.5); s.visible = false; box.addChild(s); bits.push({ s, what, i, key, a: 0, v: 0, x: 0, y: 0, on: false }) } dirty = true; if (rig.still) fit() }
    if (!want.length) { put(); return } const urls = want.map(w => goodUrl(w[1])); if (urls.every(u => PIXI.Assets.get(u))) put(); else void Promise.allSettled(urls.map(u => PIXI.Assets.load(u))).then(put)
  }
  const hang = (warp: (s: { rest: number[]; pos: Float32Array }) => void, f: number, live: boolean) => {
    const w = spots?.[now.name]; for (const b of bits) {
      const at = !w ? null : b.what === 'hat' ? [w[0], w[1], w[4]] : b.what === 'scarf' ? [w[2], w[3], w[4]] : w[8] ? [w[5] + BAG_AT[b.i][0] * hs * 0.9, w[6] + BAG_AT[b.i][1] * hs * 0.9, w[7]] : null; b.s.visible = !!at; if (!at) { b.on = false; continue }
      one.rest[0] = at[0]; one.rest[1] = at[1]; warp(one); const x = one.pos[0], y = one.pos[1], wide = (b.what === 'hat' ? 0.4 : b.what === 'scarf' ? 0.225 : b.key ? 0.1 : 0.1) * hs * k
      if (b.what === 'bag') { const gx = x + rig.view.x / (rig.view.scale.x || 1), gy = y + rig.view.y / (rig.view.scale.y || 1); if (live) { const dx = b.on ? cap(gx - b.x, 60) : 0, dy = b.on ? cap(gy - b.y, 60) : 0; b.v += (-150 * b.a - 5.5 * b.v) * DT + (dx * 0.05 + dy * 0.015 * (b.i % 2 ? 1 : -1)) * (b.key ? 1 : 0.45); b.a = cap(b.a + b.v * DT, 0.9) } b.x = gx; b.y = gy; b.on = true }
      const z = wide / b.s.texture.width; b.s.position.set(x, y); b.s.rotation = b.what === 'bag' ? b.a + (b.key ? 0 : (b.i - 1) * 0.08) : ((at[2] * Math.PI) / 180) * f + (b.what === 'hat' ? cap(J('head').rotation, 0.3) * 0.7 : 0); b.s.scale.set(b.what === 'bag' ? z : z * f, z)
    }
  }
  // 걸음과 달리기: 가는 거리로 발을 바꾼다. 디딘 발은 땅에 붙어 있고 다리만 뒤로 눕는다
  let half = false, px = NaN, plant = 0, legA = true, feet = 0, bob = 0, idleFor = 1, pace = 0, base = NaN, aloft = false, touch = 9
  /* 자리는 장면의 자로 잰다: 몸이 눌리고 늘어나도 간 거리가 변하지 않는다 */ const mover = () => (rig.view.parent?.label === 'mover' ? rig.view.parent : null), unit = () => (rig.root.scale.x || 1) * Math.abs(rig.view.scale.x || 1) * Math.abs(mover()?.scale.x || 1), hip = P['hip']?.[1] ?? fy - tall * 0.36
  const tramp = (q: Read): boolean => {
    const m = mover(), u = unit(), X = (m ? m.x + rig.view.x * m.scale.x : rig.view.x), size = tall * k * u, d = Number.isNaN(px) ? 0 : X - px; px = X; feet = 0; bob = 0
    if (!q.stride || Math.abs(d) > size * 0.5 || !has('walk-a') || !has('walk-b')) { idleFor = 1; pace = 0; return false }
    if (Math.abs(d) < size * 0.0008) { idleFor += DT; return false }
    const dir = Math.sign(d), v = Math.abs(d) / DT / size, fresh = idleFor > 0.12; pace = fresh ? v : pace + (v - pace) * 0.15; idleFor = 0; const run = pace > STRIDE.runAt && has('run-a') && has('run-b'), L = size * (run ? STRIDE.run : STRIDE.walk); if (fresh) plant = X - dir * L * (run ? 0 : 0.3)
    let gone = ((X - plant) * dir) / L; if (gone < 0) { plant = X; gone = 0 } while (gone >= 1) { plant += dir * L; gone -= 1; legA = !legA }
    const T = tread(gone, run), name = run ? (T.pushing ? 'run-b' : 'run-a') : legA ? 'walk-a' : 'walk-b', flip = dir * Math.sign(rig.view.scale.x || 1) < 0; if (now.name !== name || now.flip !== flip) { from = headOf(now); now = { name, flip, swap: false }; next = null; since = 0; half = false }
    feet = ((T.shift - (run ? 0.075 : 0)) * L) / (k * u); bob = (run ? 0.055 : 0.016) * tall * T.lift; if (run && !T.pushing) feet = 0; return true
  }
  /** 떠 있는 동안은 공중 그림을 붙든다: 땅에 닿기 전에 곧게 선 그림으로 바뀌지 않게. 닿으면 0.1초 받아 준다 */
  const flying = (q: Read): Read => {
    const y = rig.view.y, size = (tall * k * unit()) / Math.abs(mover()?.scale.x || 1); if (Number.isNaN(base) || first || rig.still) base = y; base = Math.max(y, base - size * 0.14 * DT); const up = base - y; touch += DT
    if (!has('air') || q.stride || q.sit || meant) { aloft = false; return q } const was_ = aloft; aloft = up > size * (aloft ? 0.03 : now.name === 'prepare' ? 0.004 /* 웅크렸다 뜨면 곧바로 공중 그림 */ : 0.09); if (was_ && !aloft) touch = 0
    return aloft ? { ...q, ...(Math.max(q.l[1], q.r[1]) > 0 ? { l: [0.8, -0.4] as Pin, r: [0.8, -0.4] as Pin } : {}), crouch: 0.8 } : touch < 0.1 ? { ...q, crouch: 1.35, r: [0.9, 0.1] } : q
  }
  /** 공중 그림은 떠 있을 때만. 땅에서 팔을 벌리고 무릎을 굽혔다고 나오지 않는다 */ const grounded = (n: string) => has(n) && (n !== 'air' || aloft || meant === 'air' || rig.still)
  const fit = () => {
    const go = awake || first; if (!go && !dirty) return; awake = false; dirty = false
    const q0 = read(), q = flying(q0), snap = first || rig.still
    if (go) {
      if (!rig.still) clock += DT; since += DT; const c = choosePose(q, grounded, now, meant)
      const stepping = !snap && tramp(q)
      const cue = meant === 'land-up' ? 'land' : meant
      if (!snap && cue && !stepping && ['air', 'prepare', 'land', 'sit', 'walk-a', 'walk-b', 'run-a', 'run-b', 'greet'].includes(cue) && has(cue)) {
        // 발이 닿는 시각은 장면이 안다. 예약된 차렷이 동작 사이에 끼지 않게 한다.
        if (now.name !== cue) { from = headOf(now); since = 0 }
        now = { name: cue, flip: now.flip, swap: false }; next = null; half = false
      } else if (stepping) { /* 걸음이 자세를 정했다 */ }
      else if (snap) { now = { name: c.name, flip: c.flip, swap: c.swap }; since = 9; next = null }
      else if (next) { lead += DT; if (lead >= POSE_LEAD) { from = headOf(now); now = next; next = null; since = 0 } }
      else if ((c.name !== now.name || c.flip !== now.flip) && c.cost < c.held - (since < (half ? 0.07 : POSE_HOLD) ? 0.8 : half ? 0 : 0.1)) { const mid = between(now, c, has); half = !!mid; next = mid ? { ...mid, swap: c.swap } : { name: c.name, flip: c.flip, swap: c.swap }; lead = 0 }
      else if (c.name === now.name) now.swap = c.swap
      const vx = first ? 0 : cap(rig.view.x - wasX, 40), vy = first ? 0 : cap(rig.view.y - wasY, 40); wasX = rig.view.x; wasY = rig.view.y; if (!snap) { hair.velocity -= vx * 5 * (now.flip ? -1 : 1); drop.velocity -= vy * 5 } hair.step(DT); drop.step(DT);
      openFor = mood.open ? openFor + DT : 0; if (openFor > blink + 0.12) { openFor = 0; blink = 3.02 + (blink * 7.73) % 1.78 }
    }
    const pose = art.poses[now.name], f = now.flip ? -1 : 1, h = headOf(now), hx = pose.head[0], hy = pose.head[1]
    // 잇기: 가기 전에는 뒤 그림 쪽으로 기울고, 바뀐 뒤에는 앞 그림 쪽에서 돌아온다
    const releasing = meant === 'land-up' && now.name === 'land'
    const to = next ? headOf(next) : null, a = to ? 0.42 * soft(0, POSE_LEAD, lead) : 0, b = 0.46 * (1 - soft(0, POSE_EASE, since)), jx = (to ? (to[0] - h[0]) * a : (from[0] - h[0]) * b * (since < 1 ? 1 : 0)) * f, jy = 0.85 * (to ? (to[1] - h[1]) * a : (from[1] - h[1]) * b * (since < 1 ? 1 : 0)) /* 머리가 눌렸다 늘어나 보이지 않게 위아래는 조금만 */
    const sunk = now.name === 'sit' && rig.view.label !== 'seated' ? rig.seat() : 0, ring = since < 1 && !feet && !bob ? Math.sin(21 * since) * Math.exp(-6 * since) : 0, still = rig.still ? 0 : 1, sy = 1 + 0.008 * Math.sin(clock * 2.1) * still - 0.007 * ring, lean = cap(J('body').rotation, 0.3) * f * 0.7, like = LIKE[now.name]?.[0] ?? {}, nod = cap(J('head').rotation, 0.3) * f * (now.name === 'curious' || now.name === 'listen' ? 0.3 : 0.7), lag = hair.value * 0.5 + 2.2 * Math.sin(clock * 2.7) * still
    const hands: { x: number; y: number; dx: number; dy: number }[] = []
    if (pose.hands) for (const s of ['l', 'r'] as const) { const at = pose.hands[s]; if (!at) continue; const real = (s === 'l') !== now.swap ? q.l : q.r, want = like[s] ?? DOWN, d = s === 'l' ? -1 : 1, arm = tall * 0.24, far = Math.hypot(real[0] - want[0], real[1] - want[1]), hold = far > 0.9 ? 0.9 / far : 1; hands.push({ x: at[0], y: at[1], dx: d * (real[0] - want[0]) * arm * 0.42 * hold, dy: (real[1] - want[1]) * arm * 0.42 * hold }) }
    const n0 = hy + hs * 0.12, n1 = hy + hs * 0.38, neck = hy + hs * 0.2, r2 = (tall * 0.085) ** 2, rl = (tall * 0.12) ** 2, hw = hs * 0.2, turn = cap(mood.turn, 1) * f
    const odd = Math.max(0.6, Math.min(1.6, Math.abs((rig.view.scale.y || 1) / (rig.view.scale.x || 1)))), wy = odd ** -0.5, wx = odd ** 0.5 /* 장면이 준 눌림을 덜어 낸다: 그린 얼굴이 납작해지지 않게 */
    const warp = (s: { rest: ArrayLike<number>; pos: Float32Array; mesh?: Mesh }) => {
      const { rest, pos } = s
      for (let i = 0; i < rest.length; i += 2) {
        const U = rest[i], V = rest[i + 1], head = 1 - soft(n0, n1, V), up = Math.min(1, Math.max(0, (fy - V) / (fy - hy))); let x = U + jx * head + jx * 0.35 * up * (1 - head), y = V + jy * up - bob; if (feet) { const w = Math.min(1, Math.max(0, (V - hip) / Math.max(1, fy - 14 - hip))); x += feet * (0.35 + 0.65 * w * w * (3 - 2 * w)) }
        x += lean * (fy - V) * 0.8 - nod * (V - neck) * head; y += nod * (U - hx) * head
        const out = Math.abs(U - hx) / hw, tip = head * Math.max(0, Math.min(1, (out - 0.55) / 0.6)); x += lag * tip; y += drop.value * 0.35 * tip + (V < hy - hs * 0.13 ? drop.value * 0.2 : 0); if (V < hy - hs * 0.15) x += lag * 1.4 * Math.min(1, (hy - hs * 0.15 - V) / (hs * 0.1)) // 머리카락 끝과 정수리 머리
        x += turn * 3 * head * Math.max(0, 1 - out * out)
        for (const t of hands) { const e = ((U - t.x) ** 2 + (V - t.y) ** 2) / r2; if (e < 6) { const w = Math.exp(-e); x += t.dx * w; y += t.dy * w } }
        if (releasing) {
          const lift = soft(0.045, 0.14, since)
          y -= tall * 0.044 * up * lift
          x -= tall * 0.028 * up * lift
          for (const hand of hands) if (hand.y > fy - tall * 0.18) {
            const d = ((U - hand.x) ** 2 + (V - hand.y) ** 2) / r2
            y -= tall * 0.115 * lift * Math.exp(-d)
          }
        }
        if (pose.loose) for (const t of pose.loose) { const e = ((U - t[0]) ** 2 + (V - t[1]) ** 2) / rl; if (e < 6) { const w = Math.exp(-e); x += lag * 1.2 * w - 5 * ring * w; y += drop.value * 0.3 * w } }
        pos[i] = (x - fx) * f * (1 + 0.45 * (1 - sy)) * k * wx; pos[i + 1] = (y - fy) * sy * k * wy - sunk
      }
      if (s.mesh) { s.mesh.geometry.getBuffer('aPosition').update(); s.mesh.visible = true }
    }
    // 머리에 쓴 것이 그림의 머리를 따라가게 머리 관절을 옮긴다. 종이로 만든 지닌 것(가방 · 망토)은 새 그림에 제 것이 있어 걸지 않는다
    { const stand = art.poses.front ?? art.poses[start], r0 = rig.rest('head'); J('head').position.set(r0.x + ((h[0] - fx) - (stand.head[0] - fx)) * k + jx * f * k, r0.y + (h[1] - stand.head[1] + jy) * k - sunk) }
    for (const n of ['head', 'body', 'arm-lower-l', 'arm-lower-r', 'beanie']) for (const c of J(n)?.children ?? []) if (c.label?.startsWith('gear-') && c.label !== 'gear-craft') c.visible = false
    for (const s of made.values()) { s.mesh.visible = false; s.mesh.alpha = 1; s.mesh.position.set(0, 0) }
    warp(sew(now.name, pose, NX, NY)); const shut = !mood.open || mood.happy || (!rig.still && openFor > blink), over = (id: string) => { const c = art.patches[`${now.name}-${id}`]; if (c) warp(sew(`${now.name}-${id}`, c, 4, 3)) }
    if (shut) over('blink'); if (mood.mouth === 'open' ? !pose.open : pose.open || mood.mouth === 'small' || mood.mouth === 'sad') over(mood.mouth === 'open' ? 'open' : mood.mouth === 'small' || mood.mouth === 'sad' ? 'round' : 'smile')
    hang(warp, f, !snap && go); first = false
  }
  const holder = new PIXI.Container(); holder.label = 'own'; rig.root.addChild(holder); holder.onRender = () => { dirty = true; fit() }
  goods(); const unwatch = watchOutfit(goods)
  return { goods, treads: has('walk-a') && has('walk-b'), points: (NX + 1) * (NY + 1), pose: () => now.name, fit: () => { dirty = true; fit() }, tick() { awake = true }, mood(m) { Object.assign(mood, m) }, hand(s, shape) { aim[s] = shape === 'point' }, handAt(s) { const p = art.poses[now.name], h = p.hands?.[now.swap ? (s === 'l' ? 'r' : 'l') : s]; return h ? { x: (h[0] - fx) * (now.flip ? -1 : 1) * k, y: (h[1] - fy) * k } : null }, act(n) { meant = n; return !!n && has(n) }, wear() {}, tuck() {}, cloth() {}, destroy() { dead = true; unwatch(); if (!holder.destroyed) holder.destroy(); if (!box.destroyed) box.destroy({ children: true }); made.clear() } }
}
