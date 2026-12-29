// apps/web/src/components/kids/papercut/motion/rig/pip-rig.ts
// 관절 핍 — 조각 그림을 관절에 매달아 어깨·팔꿈치·엉덩이·무릎·목을 따로 돌린다. 몸 낱말뿐 아니라 어느 장면에서나 쓴다.
// 좌표는 조각을 조립한 판(2006×2006) 그대로다. 자세는 날마다가 아니라 프레임마다 새로 준다: reset() → 자세 → 그림. 그래서 앞 자세가 남지 않는다.
import type { Container, Sprite, Texture } from 'pixi.js'
import type { SceneContext } from '../PixiStage'
import { wearCraft, type Crafted } from '../craft/craft-rig'
import { wearGear, type Worn } from '../grow/gear'
import { artSheet, CAST, faceFor, groupOf, type Face, type Who } from '../grow/cast'
import { Spring } from '../core'
import { isCut } from '../cuts'
import { leadNow } from '../grow/growth'
import { boardTo, frameData, onPart, PARTS_DRAWN, seatOf, stageScale, type Body, type Stage } from '../grow/stages'
import { buildJoints, type RigData } from './joints'
import { frameOf, layeredOf } from './layered-art'
import { meshBody, type MeshBody } from './mesh-body'
import { isPosed, poseBody } from './pose-body'

export type { RigData } from './joints'
export type Side = 'l' | 'r'
type Drawn = 'mouthSmile' | 'mouthOpen' | 'mouthChew'
/** none = 입 그림을 감춘다(다른 입을 그릴 때) */
export type Mouth = Drawn | 'none'
/** 손 모양. open 은 모두 가진다. point · fist · soft(느슨히 폄)는 셋째 무리만 따로 있고, 다른 무리는 활짝 편 손이나 늘어뜨린 손으로 한다 */
export type Hand = 'open' | 'point' | 'fist' | 'soft'
/** 조립 판의 자리: 입 · 두 눈 사이 · 손 가운데 · 발 */
export const PIP_AT = { mouth: [966, 838], eyes: [966, 735], hand: { l: [714, 1346], r: [1214, 1344] }, foot: { l: [776, 1760], r: [1152, 1760] }, middle: 963 } as const

type P = { x: number; y: number }
/** 두 마디 팔이 target 에 닿는 두 각(놓인 자세에서 더 돌릴 만큼). 닿지 않으면 그쪽으로 쭉 편다. bend = 팔꿈치가 꺾이는 쪽 */
export function reachAngles(shoulder: P, elbow: P, hand: P, target: P, bend: 1 | -1): { upper: number; lower: number } {
  const a = Math.hypot(elbow.x - shoulder.x, elbow.y - shoulder.y), b = Math.hypot(hand.x - elbow.x, hand.y - elbow.y)
  const dx = target.x - shoulder.x, dy = target.y - shoulder.y, d = Math.min(a + b - 0.01, Math.max(Math.abs(a - b) + 0.01, Math.hypot(dx, dy)))
  const at = Math.atan2(dy, dx), in1 = Math.acos((a * a + d * d - b * b) / (2 * a * d)), in2 = Math.acos((a * a + b * b - d * d) / (2 * a * b))
  const u = at + bend * in1, l = u - bend * (Math.PI - in2)
  const u0 = Math.atan2(elbow.y - shoulder.y, elbow.x - shoulder.x), l0 = Math.atan2(hand.y - elbow.y, hand.x - elbow.x)
  return { upper: u - u0, lower: (l - l0) - (u - u0) }
}

export type PipRig = {
  view: Container
  joint: (name: string) => Container
  /** 놓인 자세로 되돌린다 */
  reset: () => void
  eyes: (open: boolean, dx?: number, dy?: number, size?: number) => void
  mouth: (m: Mouth) => void
  /** 손이 조립 판의 (x, y) 에 가게 팔을 굽힌다 */
  reach: (side: Side, x: number, y: number, bend?: 1 | -1) => void
  /** 손을 활짝 편 손으로 바꾼다 */
  openHand: (side: Side, on: boolean) => void
  /** 손 모양을 고른다. null 은 늘어뜨린 손 */
  hand: (side: Side, shape: Hand | null) => void
  /** 머리에 다른 것을 얹거나 머리를 보여 줄 때: 핍은 털모자를 벗고, 머리칼이 곧 머리인 주인공은 볏만 눕힌다. reset 뒤에 부른다 */
  bare: (on: boolean) => void
  /** 핍의 판 위 한 점이 이 무리에서는 발에서 얼마나 떨어져 있나(장면의 좌표). 손에 든 것 · 입에 가는 것을 놓을 때 쓴다 */
  spot: (x: number, y: number) => { x: number; y: number }
  /** 앉을 때 긴 옷자락이 땅 밑으로 내려가지 않게 접는다(1 = 다 폄). reset 이 다시 편다 */
  tuck: (v: number) => void
  /** 이 조각을 머리 앞으로 */
  front: (name: string, on: boolean) => void
  /** 조각에 붙은 점(조립 판 좌표)이 지금 to 안의 어디인가 */
  at: (to: Container, name: string, x: number, y: number) => P
  /** 섬을 마치며 건네받아 지닌 것(grow/gear). 장면은 손대지 않아도 저절로 입는다 */
  worn: Worn
  /** 아이가 말로 지은 모습(craft). 이것도 저절로 입는다 */
  craft: Crafted
  /** 지금 서 있는 주인공과 그 뼈대(무리) */
  who: () => Who
  stage: () => Stage
  /** 다른 주인공이 된다. 그림이 와 있으면 그 자리에서, 아니면 온 뒤에 바뀐다. 조각 이름 · 관절 이름은 모두 같다 */
  become: (to: Who) => Promise<void>
  /** 표정. 무리마다 4 · 8 · 12 가지. 그 무리에 없는 표정은 가까운 것으로. reset 뒤에 부른다 */
  face: (f: Face) => void
  /** 얼굴을 가는 쪽으로 튼다(-1 왼쪽 ~ 1 오른쪽) */
  turn: (v: number) => void
  /** 단계 1 의 판 위 한 점이 지금 몸에서는 view 안의 어디인가(발 사이 땅이 원점) */
  board: (x: number, y: number) => P
  /** 땅에 앉을 때 내려가는 만큼 */
  seat: () => number
  /** 지금 하려는 자세의 이름(listen · read · curious …). 자세 그림을 넘기는 주인공만 듣는다. reset 이 지운다 */
  act: (name: string | null) => /** 그 자세 그림이 있다 */ boolean; /** 발을 간 거리에 맞추는 살인가 */ treads?: () => boolean
  /** 그물 살을 입고 있으면 그 살(층 그림을 받은 주인공). 아니면 null */
  skin: () => MeshBody | null
}

/** h = 장면 단위 키. view 의 원점은 두 발 사이 땅. who 를 주지 않으면 지금 「나」 */
export function pipRig(PIXI: SceneContext['PIXI'], data: RigData, sprite: (name: string, ax?: number, ay?: number) => Sprite, h: number, who: Who = leadNow(), /** 지닌 것과 지은 모습은 아이의 것이라 「나」만 입는다. 곁 친구는 제 모습 그대로다 */ dressed = who === leadNow()): PipRig {
  const view = new PIXI.Container(), made = buildJoints(PIXI, data, sprite, PIP_AT.middle), joints = made.joint, rest = made.rest
  view.scale.set(h / data.height); view.addChild(made.root)
  const head = data.parts.head.joint, mouths = {} as Record<Drawn, Sprite>, palms = {} as Record<Side, Sprite>
  for (const m of ['mouthSmile', 'mouthOpen', 'mouthChew'] as const) { const s = sprite(m), k = m === 'mouthOpen' ? 1.75 : 1.6; s.scale.set(s.scale.x * k); s.position.set(PIP_AT.mouth[0] - head[0], PIP_AT.mouth[1] - head[1] + (m === 'mouthOpen' ? 14 : 0)); s.zIndex = 1.5; joints.head.addChild(s); mouths[m] = s }
  for (const side of ['l', 'r'] as const) { const e = data.parts[`arm-lower-${side}`].joint, p = PIP_AT.hand[side], s = sprite('palm', 0.5, 0.86); s.scale.set(s.scale.x * 2.3 * (side === 'l' ? -1 : 1), s.scale.y * 2.3); s.position.set((p[0] - e[0]) * 0.72, (p[1] - e[1]) * 0.72); s.rotation = Math.atan2(p[1] - e[1], p[0] - e[0]) + Math.PI / 2; s.zIndex = 2; joints[`arm-lower-${side}`].addChild(s); palms[side] = s }
  /** 따로 그린 손 관절(hand-l · hand-r)이 있으면 핍은 그 손을 쓴다. 손 그림이 없는 주인공은 위의 펼친 손 조각을 그대로 쓴다 */
  const hands: Partial<Record<Side, Container>> = {}
  for (const side of ['l', 'r'] as const) { const hand = joints[`hand-${side}`]; if (hand) hands[side] = hand }
  const mid = [PIP_AT.eyes[0] - head[0], PIP_AT.eyes[1] - head[1]]
  // ── 누구인가: 관절과 이름은 그대로 두고 그림과 관절 자리만 갈아 끼운다 ──
  let skin: MeshBody | null = null, now: Who = 'pip', group: Stage = 1, body: Body = 1, gone = false, sized = 1, hatted = false, asked = 0
  const still = isCut('sway') // 머리 · 옷이 몸과 한 덩어리로 움직인다
  const first = Object.fromEntries(Object.entries(rest).map(([n, r]) => [n, { ...r }])), isJoint = new Set<Container>(Object.values(joints)), isPalm = new Set<Container>(Object.values(palms)), isMouth = new Set<Container>(Object.values(mouths))
  const old = Object.fromEntries(Object.keys(data.parts).map(n => [n, joints[n].children.find(c => !isJoint.has(c) && !isPalm.has(c) && !isMouth.has(c))!])), palmWas = (['l', 'r'] as const).map(k => ({ x: palms[k].x, y: palms[k].y, t: palms[k].texture }))
  const shapes: Record<'point' | 'fist' | 'soft', Texture | null> = { point: null, fist: null, soft: null }, palmNow: Record<Side, Texture> = { l: palms.l.texture, r: palms.r.texture }
  const fresh: Sprite[] = [], moved = new Map<Container, { x: number; y: number }>(), extra = new Map<string, { pin: Container; spring: Spring; hang: number; parent: string; x: number; y: number }>()
  view.once('destroyed', () => { gone = true })
  for (const c of [...Object.values(old), ...isPalm, ...isMouth]) c.label = 'own'
  /** 장면이 관절에 직접 단 것(입는 것 · 악기 · 막대)을 그 몸의 자리로 옮긴다. 한 번만 */
  const carry = () => { if (!frameData(body)) return; for (const n of PARTS_DRAWN) for (const c of joints[n].children) { if (moved.has(c) || c.label?.startsWith('gear-') || c.label === 'own' || isJoint.has(c)) continue; const j = data.parts[n].joint, at = onPart(body, n, c.x + j[0], c.y + j[1]); moved.set(c, { x: c.x, y: c.y }); c.position.set(at[0], at[1]) } }
  const hats = () => { const k = extra.get('crest'); if (now === 'pip' && !skin) old.beanie.visible = !hatted; skin?.wear(hatted, caped()); if (k) k.pin.visible = !hatted; for (const n of ['lock-l', 'lock-r']) { const e = extra.get(n); if (e) e.pin.zIndex = hatted ? 1.8 : 6 } }
  const caped = () => rig.worn?.list().includes('cape') || !!rig.craft?.things().some(t => t.at === 'on-back')
  /** 제 망토가 있는 주인공은 받은 망토를 두르거나 등에 무엇을 멜 때 제 것을 벗는다 */
  const cloaks = () => { const own = !caped(); skin?.wear(hatted, !own); for (const n of ['cloak', 'cape-l', 'cape-r', 'clasp']) { const e = extra.get(n); if (e) e.pin.visible = own } }
  const dress = (to: Who, sheet?: Texture) => {
    clearDrag(); for (const { pin } of extra.values()) if (!pin.destroyed) pin.destroy({ children: true }); extra.clear(); for (const s of fresh.splice(0)) if (!s.destroyed) s.destroy()
    for (const [c, p] of moved) if (!c.destroyed) c.position.set(p.x, p.y); moved.clear(); skin?.destroy(); skin = null; now = to; group = groupOf(to)
    for (const [n, r] of Object.entries(first)) rest[n] = { ...r }
    const art = layeredOf(to), pip = to === 'pip' && !art, C = to === 'pip' || art ? null : CAST[to], S = frameData(body = art ? frameOf(art, group) : group)
    for (const o of Object.values(old)) o.visible = pip
    made.root.scale.set(stageScale(body) * sized)
    /** 그 조각의 관절이 그 판의 어디인가. 머리에 붙은 것은 단계 1 의 판 그대로(머리 관절이 통째로 줄어든다) */
    const joint = (n: string): readonly number[] => S?.joint[n] ?? data.parts[n].joint
    if (S) { for (const n of [...PARTS_DRAWN, 'head', 'tail']) { const d = data.parts[n], up = d.parent ? S.joint[d.parent] : [PIP_AT.middle, 1800], me = S.joint[n]; rest[n] = { ...rest[n], x: me[0] - up[0], y: me[1] - up[1], z: /lower/.test(n) ? -1 : rest[n].z } } rest.head.s = S.head }
    // 층 그림을 받은 주인공: 조각은 모두 감추고 같은 관절에 그물 살을 입힌다
    if (art && sheet) { for (const n of ['l', 'r']) { rest[`leg-upper-${n}`].z = -4; rest[`arm-lower-${n}`].z = rest[`leg-lower-${n}`].z = 0.5 } rest.head.z = 9; skin = isPosed(art) ? poseBody(PIXI, art, sheet, { root: made.root, view, joint: n => joints[n], body, still, seat: () => (seatOf(body) * sized) / made.root.scale.x, rest: n => rest[n] }) : meshBody(PIXI, art, sheet, { root: made.root, view, joint: n => joints[n], base: n => data.parts[n].joint, body, still }) }
    if (C && sheet) {
      const cut = (n: string) => { const f = C.frames[n]; return new PIXI.Texture({ source: sheet.source, frame: new PIXI.Rectangle(f.x, f.y, f.w, f.h) }) }
      const paint = (n: string, at: readonly number[]) => { const f = C.frames[n], s = new PIXI.Sprite(cut(n)); s.anchor.set(0.5); s.scale.set(1 / data.scale); s.position.set(f.cx - at[0], f.cy - at[1]); s.label = 'own'; return s }
      for (const n of Object.keys(data.parts)) { if (!C.frames[n]) continue; const own = data.parts[n].parent === 'head' || n === 'head' ? data.parts[n].joint : joint(n), s = paint(n, own); joints[n].addChildAt(s, 0); fresh.push(s) }
      for (const n of ['l', 'r']) rest[`leg-upper-${n}`].z = -4; rest.tail.z = -5; rest.head.z = 9 // 겹 옷깃 위에 얼굴이 온다
      // 덧조각에 매달린 덧조각(꼬리의 둘째 · 셋째 마디)은 제 부모 다음에 단다
      const deep = (n: string): number => { const e = C.frames[n]?.extra; return e ? 1 + deep(e.parent) : 0 }
      for (const n of Object.keys(C.frames).filter(deep).sort((a, b) => deep(a) - deep(b))) {
        const e = C.frames[n].extra!
        const up = extra.get(e.parent), from = up ? C.frames[e.parent].extra!.joint : data.parts[e.parent].parent === 'head' || e.parent === 'head' ? data.parts[e.parent].joint : joint(e.parent), pin = new PIXI.Container()
        pin.sortableChildren = true; pin.label = 'own'; pin.position.set(e.joint[0] - from[0], e.joint[1] - from[1]); pin.zIndex = e.z; pin.addChild(paint(n, e.joint)); (up ? up.pin : joints[e.parent]).addChild(pin)
        extra.set(n, { pin, spring: new Spring(0, { stiffness: 70 / (0.4 + e.hang), damping: 6.4 }), hang: e.hang, parent: e.parent, x: pin.x, y: pin.y })
      }
    }
    for (const n of ['point', 'fist', 'soft'] as const) shapes[n] = C && sheet && C.frames[`hand-${n}`] ? new PIXI.Texture({ source: sheet.source, frame: new PIXI.Rectangle(C.frames[`hand-${n}`].x, C.frames[`hand-${n}`].y, C.frames[`hand-${n}`].w, C.frames[`hand-${n}`].h) }) : null
    for (const [i, k] of (['l', 'r'] as const).entries()) { palms[k].texture = palmNow[k] = C && sheet ? new PIXI.Texture({ source: sheet.source, frame: new PIXI.Rectangle(C.frames.palm.x, C.frames.palm.y, C.frames.palm.w, C.frames.palm.h) }) : palmWas[i].t; palms[k].position.set(S ? (S.hand[k][0] - S.joint[`arm-lower-${k}`][0]) * 0.84 : palmWas[i].x, S ? (S.hand[k][1] - S.joint[`arm-lower-${k}`][1]) * 0.84 : palmWas[i].y) }
    rig.worn.refit(); rig.craft?.refit(); hats(); cloaks()
  }
  const become = async (to: Who) => {
    const my = ++asked; if (to === now && (skin || !layeredOf(to))) return; /* 핍도 새 그림을 받을 수 있다: 그림이 늦게 오면 그때 입는다 */ if (to === 'pip' && !layeredOf(to)) { dress('pip'); return }
    const url = artSheet(to)!, t = PIXI.Assets.get<Texture>(url) ?? (await PIXI.Assets.load<Texture>(url)); if (!gone && !view.destroyed && my === asked) dress(to, t)
  }
  // ── 얼굴: 눈 넷 · 입 셋 · 눈썹 둘. 장면이 부르는 eyes · mouth 만으로도 눈썹이 따라온다 ──
  /** 셋째 무리의 눈동자: 보는 쪽과 크기가 따로 있다 */
  type Gaze = 'left' | 'right' | 'up' | 'down' | 'wide' | 'soft'
  const GAZE = ['left', 'right', 'up', 'down', 'wide', 'soft'] as const
  const mood = { open: true, dx: 0, dy: 0, size: 1, mouth: 'mouthSmile' as Mouth, flip: false, lift: null as number | null, tilt: 0, eyes: null as null | 'happy' | 'half', turn: 0, look: null as null | Gaze, skew: 0 }
  const show = () => {
    const m = mood
    if (skin) { for (const n of ['eyes-open', 'eyes-closed']) joints[n].visible = false; for (const s of [...Object.values(mouths), ...Object.values(palms)]) s.visible = false; skin.mood({ open: m.open, happy: m.eyes === 'happy' || (!m.open && m.mouth === 'mouthOpen'), half: m.eyes === 'half' || m.look === 'soft', dx: m.look === 'left' ? -14 : m.look === 'right' ? 14 : m.dx, dy: m.look === 'up' ? -14 : m.look === 'down' ? 14 : m.dy, size: m.size, mouth: m.mouth === 'none' ? null : m.flip ? 'sad' : m.mouth === 'mouthOpen' ? 'open' : m.mouth === 'mouthChew' ? 'small' : 'smile', lift: m.lift ?? (m.size > 1.03 ? -26 : m.mouth === 'mouthOpen' ? -12 : 0), tilt: m.tilt, skew: m.skew, turn: m.turn }); return }
    const happy = extra.get('eyes-happy'), half = extra.get('eyes-half'), which = m.eyes ?? (!m.open && m.mouth === 'mouthOpen' ? 'happy' : null), use = which === 'happy' && happy ? 'happy' : which === 'half' && half ? 'half' : m.open && which !== 'happy' ? 'open' : 'closed', side = 26 * m.turn
    // 눈동자가 있으면 눈을 통째로 밀지 않고 눈동자를 돌린다
    const to: Gaze | null = use !== 'open' || !extra.has('eyes-left') ? null : m.look ?? (Math.abs(m.dx) >= 7 && Math.abs(m.dx) >= Math.abs(m.dy) ? (m.dx < 0 ? 'left' : 'right') : Math.abs(m.dy) >= 7 ? (m.dy < 0 ? 'up' : 'down') : Math.abs(m.turn) > 0.45 ? (m.turn < 0 ? 'left' : 'right') : null), slide = to ? 0.35 : 1
    joints['eyes-open'].visible = use === 'open' && !to; for (const g of GAZE) { const e = extra.get(`eyes-${g}`); if (e) e.pin.visible = to === g } joints['eyes-closed'].visible = use === 'closed'; if (happy) happy.pin.visible = use === 'happy'; if (half) half.pin.visible = use === 'half'
    for (const e of [joints['eyes-open'], joints['eyes-closed'], happy?.pin, half?.pin, ...GAZE.map(g => extra.get(`eyes-${g}`)?.pin)]) if (e) { e.scale.set(m.size); e.position.set(m.dx * slide + side + mid[0] * (1 - m.size), m.dy * slide + mid[1] * (1 - m.size)) }
    for (const k of Object.keys(mouths) as Drawn[]) { const s = mouths[k]; s.visible = k === m.mouth; s.position.set(PIP_AT.mouth[0] - head[0] + side * 1.1, PIP_AT.mouth[1] - head[1] + (k === 'mouthOpen' ? 14 : 0) + (now === 'pip' ? 0 : CAST[now].mouth)); s.scale.y = Math.abs(s.scale.y) * (m.flip ? -1 : 1) }
    const lift = m.lift ?? (m.size > 1.03 ? -26 : m.mouth === 'mouthOpen' ? -12 : 0)
    for (const [k, d] of [['l', -1], ['r', 1]] as const) { const b = extra.get(`brow-${k}`); if (b) { b.pin.position.set(b.x + side + m.dx * 0.3, b.y + lift + m.dy * 0.4 + (k === 'l' ? m.skew : -m.skew * 0.4)); b.pin.rotation = m.tilt * d } }
    const nose = extra.get('snout'); if (nose) nose.pin.x = nose.x + side * 1.5
  }
  // 덧조각: 몸과 머리가 움직인 만큼 늦게 따라온다. 멈춘 화면이면 흔들리지 않는다
  const last = { x: 0, y: 0, b: 0, h: 0, on: false }
  // 여운: 머리와 팔뚝이 몸짓보다 늦게 와서 조금 지나쳤다 멈춘다. 장면은 각(rotation)만 주므로, 늦는 만큼은 기울임(skew) 두 칸에 싣는다(둘을 반대로 주면 더 돈 것과 같다)
  const drag = (['head', 'arm-lower-l', 'arm-lower-r', 'arm-upper-l', 'arm-upper-r'] as const).map(n => ({ n, spring: new Spring(0, { stiffness: n === 'head' ? 130 : 170, damping: n === 'head' ? 13 : 12 }), was: 0 })), clearDrag = () => { for (const d of drag) { joints[d.n].skew.set(0, 0); d.spring.value = 0; d.spring.velocity = 0 } }
  const world = (n: string) => { const up = n === 'head' || n.startsWith('arm-upper') ? 0 : joints[n.replace('lower', 'upper')].rotation; return view.rotation + joints.body.rotation + up + joints[n].rotation }
  const follow = () => {
    const amount = group === 3 ? 1 : group === 2 ? 0.45 : skin ? 0.3 : 0; if (!amount) return
    for (const d of drag) { const now_ = world(d.n), by = last.on ? Math.max(-0.35, Math.min(0.35, now_ - d.was)) : 0; d.was = now_; d.spring.target = 0; d.spring.velocity -= by * (d.n === 'head' ? 4.2 : d.n.includes('lower') ? 7 : 2.4) * amount; d.spring.step(1 / 60); const v = Math.max(-0.42, Math.min(0.42, d.spring.value)); joints[d.n].skew.set(-v, v) }
  }
  const lag = () => {
    skin?.tick(); if ((!extra.size && !skin) || still) return
    follow()
    const b = joints.body.rotation + view.rotation, hd = b + joints.head.rotation, dx = last.on ? view.x - last.x : 0, dy = last.on ? view.y - last.y : 0, db = last.on ? b - last.b : 0, dh = last.on ? hd - last.h : 0; last.x = view.x; last.y = view.y; last.b = b; last.h = hd; last.on = true
    const unit = Math.max(0.05, Math.abs(view.scale.y))
    for (const e of extra.values()) { if (!e.hang) continue; const inHead = e.parent === 'head' || e.parent === 'beanie', push = Math.max(-6, Math.min(6, (dx * 0.0085 - dy * 0.003) / unit + (inHead ? dh : db) * 24)); e.spring.target = 0; e.spring.velocity += push * e.hang * 0.6; e.spring.step(1 / 60); e.pin.rotation = Math.max(-0.6, Math.min(0.6, e.spring.value)) - (inHead ? hd : b) * 0.5 * Math.min(1, e.hang) }
  }
  const hat = (on: boolean) => { hatted = on; hats() }
  const worn = wearGear(PIXI, { view, joint: n => joints[n], stage: () => group, body: () => body, who: () => now, hat, data }, dressed ? undefined : [])
  const rig: PipRig = {
    view, joint: n => joints[n], worn, craft: wearCraft(PIXI, { view, joint: n => joints[n], stage: () => group, body: () => body, who: () => now, hat, worn, skin: () => skin, data }, k => { sized = k; made.root.scale.set(stageScale(body) * k) }, dressed), stage: () => group, who: () => now, become,
    spot(x, y) { const k = view.scale.y; if (!frameData(body)) return { x: (x - PIP_AT.middle) * k, y: (y - 1760) * k }; const b = rig.board(x, y); return { x: b.x * k, y: b.y * k } },
    board(x, y) { const [bx, by] = boardTo(body, x, y), k = made.root.scale.x; return { x: (bx - PIP_AT.middle) * k, y: (by - 1800) * k } },
    act: n => skin?.act?.(n) ?? false, treads: () => skin?.treads ?? false, seat: () => seatOf(body) * sized, skin: () => skin,
    reset() { lag(); rig.worn.sway(); rig.craft.sway(); carry(); made.reset(); Object.assign(mood, { open: true, dx: 0, dy: 0, size: 1, mouth: 'mouthSmile', flip: false, lift: null, tilt: 0, eyes: null, turn: 0, look: null, skew: 0 }); show(); if (extra.size || skin) cloaks(); rig.openHand('l', false); rig.openHand('r', false); rig.tuck(1); rig.act(null) },
    // 커질 때는 두 눈 사이를 축으로
    eyes(open, dx = 0, dy = 0, size = 1) { mood.open = open; mood.dx = dx; mood.dy = dy; mood.size = size; mood.eyes = null; mood.look = null; show() },
    mouth(m) { mood.mouth = m; mood.flip = false; show() },
    face(f) {
      const v = faceFor(now, f); mood.open = v !== 'sleepy'; mood.eyes = v === 'laugh' || v === 'proud' ? 'happy' : v === 'think' || v === 'calm' ? 'half' : null; mood.size = v === 'surprised' ? 1.26 : v === 'sad' ? 0.94 : v === 'oh' && f === 'surprised' ? 1.1 : 1; mood.flip = v === 'sad'
      mood.mouth = v === 'happy' || v === 'laugh' || v === 'surprised' ? 'mouthOpen' : v === 'sleepy' || v === 'oh' || v === 'think' || v === 'whisper' ? 'mouthChew' : 'mouthSmile'; mood.lift = { surprised: -46, laugh: -22, sad: 2, think: -16, proud: -10, brave: 8, whisper: -18, happy: -10 }[v as string] ?? 0; mood.tilt = { sad: 0.5, think: 0.16, brave: -0.34, whisper: 0.14 }[v as string] ?? 0
      // 셋째 무리의 폭: 놀라면 눈동자가 작아지고, 편안하면 아래 눈꺼풀이 올라오고, 궁리하거나 자랑스러우면 눈썹 하나만 오른다
      if (group === 3) { mood.look = v === 'surprised' ? 'wide' : v === 'happy' ? 'soft' : v === 'whisper' ? 'left' : v === 'oh' ? 'up' : null; mood.skew = v === 'think' ? -20 : v === 'proud' ? -14 : v === 'whisper' ? -10 : 0; if (v === 'surprised') mood.size = 1.14; if (v === 'calm') { mood.eyes = null; mood.look = 'soft' } }
      show()
    },
    turn(v) { mood.turn = v; for (const k of ['l', 'r'] as const) for (const i of [1, 2, 3]) joints[`gill-${k}${i}`].x = rest[`gill-${k}${i}`].x - 22 * v; joints.beanie.x = rest.beanie.x + 8 * v; show() },
    reach(side, x, y, bend = side === 'l' ? -1 : 1) {
      const S = frameData(body), s = S ? S.joint[`arm-upper-${side}`] : data.parts[`arm-upper-${side}`].joint, e = S ? S.joint[`arm-lower-${side}`] : data.parts[`arm-lower-${side}`].joint, q = S ? S.hand[side] : PIP_AT.hand[side], v = (a: readonly number[]) => ({ x: a[0], y: a[1] })
      const go = (b: number) => reachAngles(v(s), v(e), v(q), v(boardTo(body, x, y)), b as 1 | -1)
      // 팔이 긴 무리는 팔꿈치를 늘 바깥으로 꺾는다. 안으로 꺾으면 두 팔이 가슴 앞에서 엇갈려 얼굴과 물건을 가린다
      const out = (r: { upper: number }) => { const c = Math.cos(r.upper), n = Math.sin(r.upper), dx = e[0] - s[0], dy = e[1] - s[1]; return Math.abs(s[0] + dx * c - dy * n - PIP_AT.middle) }
      const low = (r: { upper: number }) => (e[0] - s[0]) * Math.sin(r.upper) + (e[1] - s[1]) * Math.cos(r.upper)
      const a = go(bend), r = group === 3 && y < 1060 && y > 560 ? ((b: { upper: number; lower: number }) => (low(b) > low(a) ? b : a))(go(-bend)) /* 손이 얼굴에 가면 팔꿈치를 떨군다. 들면 얼굴을 가린다 */ : group === 1 || Math.abs(x - PIP_AT.middle) > 300 ? a : ((b: { upper: number; lower: number }) => (out(b) > out(a) + 1 ? b : a))(go(-bend)); joints[`arm-upper-${side}`].rotation = r.upper; joints[`arm-lower-${side}`].rotation = r.lower
    },
    // 핍의 펼친 손은 R24 그린 손(기울이기 · 손바닥 조각 숨김), 다른 주인공과 다른 손 모양은 D2 의 손바닥 조각
    openHand(side, on) {
      const hand = hands[side]
      if (skin) { rig.hand(side, on ? 'open' : null); return }
      if (hand && now === 'pip') { palms[side].visible = false; hand.visible = true; hand.rotation = on ? (side === 'l' ? -0.1 : 0.1) : 0 }
      else rig.hand(side, on ? 'open' : null)
    },
    hand(side, shape) {
      if (skin) { skin.hand(side, shape); return }
      const hand = hands[side]
      if (hand && now === 'pip' && (shape === 'open' || shape === null)) { rig.openHand(side, shape === 'open'); return }
      const t = shape && shape !== 'open' ? shapes[shape] : null; palms[side].visible = shape === 'open' || !!t || (group < 3 && shape === 'point'); if (shape) palms[side].texture = t ?? palmNow[side]
    },
    bare(on) { if (skin) { skin.wear(on || hatted, caped()); return } if (now === 'pip') joints.beanie.visible = !on; else { const k = extra.get('crest'); if (k) k.pin.visible = !on && !hatted } },
    tuck(v) { skin?.tuck(v); for (const n of ['cloak', 'wing-low-l', 'wing-low-r', 'coat-l', 'coat-r']) { const e = extra.get(n); if (e) e.pin.scale.y = v } },
    front(n, on) { joints[n].zIndex = on ? 50 : rest[n].z },
    at(to, n, x, y) { const own = n.startsWith('arm-lower-') ? skin?.handAt?.(n.endsWith('l') ? 'l' : 'r') : null; if (own) return to.toLocal(own, made.root); const p = onPart(body, n, x, y); return to.toLocal({ x: p[0], y: p[1] }, joints[n]) },
  }
  const url0 = artSheet(who)
  if (url0) { const have = PIXI.Assets.get<Texture>(url0); if (have) dress(who, have); else { made.root.visible = false; void become(who).catch(() => undefined).then(() => { if (!gone && !view.destroyed) made.root.visible = true }) } }
  rig.reset()
  return rig
}
