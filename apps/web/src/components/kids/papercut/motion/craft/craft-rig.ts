// apps/web/src/components/kids/papercut/motion/craft/craft-rig.ts
// 지은 말을 관절 핍에게 입힌다. 자리 다섯: 무늬 색(윗옷 · 모자 줄) · 크기 · 머리 · 손과 팔 · 등. 얼굴 · 몸 색 · 아가미는 바꾸지 않는다(닻).
// 관절 핍이 태어날 때 스스로 부르므로 장면은 아무것도 고치지 않는다. 자리의 좌표는 단계 1 의 조립 판이고, 자란 몸으로는 onPart 가 옮긴다.
import type { Container, Sprite, Texture } from 'pixi.js'
import { Spring } from '../core'
import type { SceneContext } from '../PixiStage'
import { frameData, onPart, type Body, type Stage } from '../grow/stages'
import { BODY_SHEET, CAST, castSheet, type Who } from '../grow/cast'
import type { Worn } from '../grow/gear'
import type { MeshBody } from '../rig/mesh-body'
import body from '../body/body-atlas.json'
import { clothOf } from './cloth'
import { craftNow, watchCraft } from './craft-state'
import { CUT_PAD, cutPicture } from './cut-picture'
import { nounKind } from './nouns'
import { COLORS, SIZES, type Spot, type Thing } from './say'

type Box = { x: number; y: number; w: number; h: number }
/** 윗옷이 있는 조각들 · 핍의 노란 윗옷 · 털모자의 흰 줄 */
const SEWN = ['body', 'arm-upper-l', 'arm-upper-r', 'arm-lower-l', 'arm-lower-r'], PIP_TOP = [247, 176, 22], PIP_BAND = [250, 236, 208]
type Seat = { on: string; x: number; y: number; /** 가장 긴 쪽(조립 판) */ size: number; /** 그림의 어디를 그 점에 맞추나(0 위 · 1 아래) */ ay: number; z: number; /** 매달려 흔들리는 만큼 */ hang: number; /** 팔이 돌아도 똑바로 */ upright?: boolean; r?: number }
export const SEATS: Readonly<Record<Spot, Seat>> = {
  'on-head': { on: 'head', x: 966, y: 246, size: 400, ay: 1, z: 40, hang: 0.55 }, 'under-head': { on: 'head', x: 966, y: 1000, size: 330, ay: 0, z: 40, hang: 0.7 },
  'in-hand': { on: 'arm-lower-r', x: 1222, y: 1366, size: 370, ay: 0.5, z: 3, hang: 0.8, upright: true }, 'on-hand': { on: 'arm-lower-r', x: 1222, y: 1350, size: 350, ay: 1, z: 3, hang: 0.5, upright: true }, 'under-hand': { on: 'arm-lower-r', x: 1222, y: 1420, size: 330, ay: 0, z: -2, hang: 1.2, upright: true },
  'under-arm': { on: 'body', x: 1212, y: 1196, size: 320, ay: 0.5, z: 0.9, hang: 0.2, r: 0.1 }, 'on-arm': { on: 'arm-lower-r', x: 1204, y: 1262, size: 330, ay: 1, z: 3, hang: 0.5, upright: true }, 'in-arm': { on: 'body', x: 963, y: 1236, size: 400, ay: 0.5, z: 12, hang: 0.15 },
  'on-back': { on: 'body', x: 1222, y: 1060, size: 560, ay: 0.5, z: -10, hang: 0.3, r: 0.16 },
}
/** 모자는 쓰고(모자 자리를 다 덮고), 왕관은 얹고, 메는 것은 등에서 양쪽으로 보인다(어깨가 좁고 긴 몸은 한쪽으로 비켜) */
const seatFor = (t: Thing, grown: boolean): Seat => { const s = SEATS[t.at], k = nounKind(t.word); return t.at === 'on-head' && t.word === 'crown' ? { ...s, y: 330, size: 620, hang: 0.2 } : t.at === 'on-head' && k === 'hat' ? { ...s, y: 604, size: 1040, hang: 0.1 } : t.at === 'on-back' && k === 'pack' ? grown ? { ...s, x: 1130, y: 1130, size: 820, r: 0.16 } : { ...s, x: 963, y: 1150, size: 700, r: 0 } : s }

type Rig = { view: Container; joint: (n: string) => Container; stage: () => Stage; body: () => Body; who: () => Who; hat: (on: boolean) => void; worn: Worn; /** 그물 살을 입은 주인공이면 그 살 */ skin?: () => MeshBody | null; data: { scale: number; parts: Record<string, { joint: number[]; center: number[]; off: number[] }> } }
export type Crafted = {
  /** 프레임마다 한 번: 매달린 것이 몸보다 늦게 따라오고, 든 것은 똑바로 선다 */ sway: () => void
  /** 다시 입힌다(단계가 바뀐 뒤) */ refit: () => void
  /** 그림을 다 오려 입힌 뒤 풀린다(멈춘 그림을 굽기 전에 기다린다) */ ready: () => Promise<void>
  /** 지금 입은 것(자세를 정하는 데 쓴다) */ things: () => readonly Thing[]
  /** 크기를 다 보여 준다(홈의 핍 짓기). 다른 무대에서는 반만 커지고 작아진다 — 자리를 넘치지 않게 */ full: (on: boolean) => void
}
export function wearCraft(PIXI: SceneContext['PIXI'], rig: Rig, resize: (k: number) => void, /** 거짓이면 아무것도 입지 않는다(곁 친구) */ on = true): Crafted {
  let nodes: { pin: Container; spring: Spring; seat: Seat; r: number }[] = [], overlays: Sprite[] = [], made: Texture[] = [], turn = 0, gone = false, wide = false, list: readonly Thing[] = []; const was = { x: 0, y: 0, first: true }
  const clear = () => { for (const n of nodes) if (!n.pin.destroyed) n.pin.destroy({ children: true }); for (const o of overlays) if (!o.destroyed) o.destroy(); for (const t of made) t.destroy(true); nodes = []; overlays = []; made = [] }
  const dress = async () => {
    const my = ++turn, { look, pictureOf } = craftNow(), st = rig.body(), grown = frameData(st)
    const cuts = await Promise.all(look.things.map(async t => { const p = pictureOf(t.word); return p ? { t, cut: await cutPicture(p, t.color) } : null })); if (look.color && rig.who() === 'pip') await PIXI.Assets.load(BODY_SHEET).catch(() => null)
    if (gone || rig.view.destroyed || my !== turn) return
    clear(); list = cuts.flatMap(c => (c?.cut ? [c.t] : []))
    const k = look.size ? SIZES[look.size][0] : 1; resize(wide ? k : 1 + (k - 1) * 0.5)
    const flesh = rig.skin?.() ?? null; flesh?.cloth(look.color ? COLORS[look.color] : null)
    if (look.color && !flesh) {
      const who = rig.who(), C = who === 'pip' ? null : CAST[who], sheet = PIXI.Assets.get<Texture>(who === 'pip' ? BODY_SHEET : castSheet(who)), img = sheet?.source.resource as CanvasImageSource | undefined, u = 1 / rig.data.scale
      const lay = (n: string, top: readonly number[], hold: Container, at: (f: Box) => readonly number[], z: number) => {
        const f = (C ? C.frames[n] : (body.frames as Record<string, Box>)[n]) as Box | undefined; if (!f || !img) return
        const c = clothOf(`${who}/${n}`, img, f, top); if (!c) return
        const tex = new PIXI.Texture({ source: new PIXI.CanvasSource({ resource: c.canvas }) }), s = new PIXI.Sprite(tex), p = at(f); s.anchor.set(0.5); s.scale.set(u); s.position.set(p[0], p[1]); s.tint = COLORS[look.color!]; s.label = 'gear-cloth'; s.zIndex = z; hold.addChild(s); overlays.push(s); made.push(tex)
      }
      for (const n of C ? SEWN : ['body']) { const d = rig.data.parts[n], j = grown ? grown.joint[n] : d.joint; lay(n, C?.top ?? PIP_TOP, rig.joint(n), f => (C ? [C.frames[n].cx - j[0], C.frames[n].cy - j[1]] : (void f, [d.center[0] + d.off[0] - j[0], d.center[1] + d.off[1] - j[1]])), 0.05) }
      const hold = C ? null : rig.joint('beanie').children.find(c => c.label === 'own') as Container | undefined, o = rig.data.parts.beanie.off; if (hold) lay('beanie', PIP_BAND, hold, () => o, 1) // 핍만: 털모자의 흰 줄도 같은 색으로
    }
    let hat = false, back = false
    for (const c of cuts) {
      if (!c?.cut) continue
      const { t, cut } = c, seat = seatFor(t, !!grown), tex = new PIXI.Texture({ source: new PIXI.CanvasSource({ resource: cut.canvas }) }), s = new PIXI.Sprite(tex), u = (seat.size * (t.size ? SIZES[t.size][1] : 1)) / Math.max(cut.w, cut.h), at = onPart(st, seat.on, seat.x, seat.y), pin = new PIXI.Container()
      s.anchor.set(0.5, (CUT_PAD + cut.h * seat.ay) / (cut.h + 2 * CUT_PAD)); s.scale.set(u); pin.position.set(at[0], at[1]); pin.zIndex = seat.z; pin.label = 'gear-craft'; pin.addChild(s); rig.joint(seat.on).addChild(pin); made.push(tex)
      nodes.push({ pin, spring: new Spring(0, { stiffness: 110, damping: 7 }), seat, r: seat.r ?? 0 }); if (t.at === 'on-head' && nounKind(t.word) === 'hat' && t.word !== 'crown') hat = true; if (t.at === 'on-back') back = true
    }
    // 모자를 쓰면 털모자와 차장 모자를, 등에 메면 망토와 우편 가방을 잠시 벗는다
    rig.hat(hat || rig.worn.list().includes('cap')); rig.worn.grow('cap', hat ? 0 : 1); rig.worn.grow('pencil', hat ? 0 : 1); rig.worn.grow('cape', back ? 0 : 1); rig.worn.grow('bag', back ? 0 : 1)
  }
  let last: Promise<void> = Promise.resolve(); const go = () => { if (on) last = dress().catch(() => undefined) }, off = watchCraft(go); rig.view.once('destroyed', () => { gone = true; off(); for (const t of made) t.destroy(true) })
  const first = craftNow().look; if (first.color || first.size || first.things.length) go()
  return {
    ready: () => last,
    refit: () => { const l = craftNow().look; if (nodes.length || overlays.length || l.color || l.size || l.things.length) go() }, things: () => list, full(v) { if (v !== wide) { wide = v; go() } },
    sway() {
      if (!nodes.length) return
      const v = rig.view, dx = was.first ? 0 : v.x - was.x, dy = was.first ? 0 : v.y - was.y; was.x = v.x; was.y = v.y; was.first = false; const push = Math.max(-5, Math.min(5, (dx * 0.007 - dy * 0.004) / Math.max(0.05, v.scale.y)))
      const arm = v.rotation + rig.joint('body').rotation + rig.joint('arm-upper-r').rotation + rig.joint('arm-lower-r').rotation
      for (const n of nodes) { n.spring.target = 0; n.spring.velocity += push * n.seat.hang * 0.6; n.spring.step(1 / 60); n.pin.rotation = n.r + Math.max(-0.6, Math.min(0.6, n.spring.value)) - (n.seat.upright ? arm : 0) }
    },
  }
}
/** 든 자리에 맞는 팔의 자세(홈의 무대에서). e = 0 → 1 */
export function holdPose(P: { front: (n: string, on: boolean) => void; reach: (s: 'l' | 'r', x: number, y: number, bend?: 1 | -1) => void; openHand: (s: 'l' | 'r', on: boolean) => void }, things: readonly Thing[], e: number, t: number): void {
  const at = things.find(x => !x.at.endsWith('head') && x.at !== 'on-back')?.at; if (!at || e <= 0) return
  const to = (s: 'l' | 'r', x: number, y: number, bend?: 1 | -1) => { const [a, b] = s === 'l' ? [714, 1346] : [1214, 1344]; P.front(`arm-upper-${s}`, true); P.reach(s, a + (x - a) * e, b + (y - b) * e, bend) }, bob = 8 * Math.sin(t * 2.1)
  if (at === 'in-hand') to('r', 1420, 1190 + bob); else if (at === 'on-hand') { to('r', 1470, 1150 + bob); P.openHand('r', false) } else if (at === 'under-hand') to('r', 1440, 1040 + bob); else if (at === 'on-arm') to('r', 1500, 1080 + bob, 1); else if (at === 'under-arm') to('r', 1290, 1330, 1); else if (at === 'in-arm') { to('l', 838, 1300, -1); to('r', 1096, 1300, 1) }
}
