// apps/web/src/components/kids/papercut/motion/grow/gear.ts
// 지닌 것을 핍에게 입힌다. 관절 핍(rig/pip-rig)이 태어날 때 스스로 부르므로 장면은 아무것도 고치지 않아도 된다.
// 조각은 관절에 매달려 몸과 같이 움직이고, 매달린 것(소라 · 종 · 가방 · 망토)은 몸보다 한 박자 늦게 흔들린다.
import type { Container, Sprite, Texture } from 'pixi.js'
import { Spring } from '../core'
import type { SceneContext } from '../PixiStage'
import atlas from './gear-atlas.json'
import type { Who } from './cast'
import { growthNow, wornKeepsakes, type Keepsake } from './growth'
import { fitGear, frameData, onPart, pinGear, type Body, type Stage } from './stages'

export const GEAR_ATLAS = '/kids/papercut/grow/gear-atlas.webp'
export type GearPiece = keyof typeof atlas.pieces
type Piece = { x: number; y: number; w: number; h: number; c: number[]; joint: string; z: number }
const PIECES = atlas.pieces as Record<GearPiece, Piece>
/** 물건 하나를 이루는 조각들. swing = 매달린 자리(조립 판 좌표)와 흔들리는 크기 */
export const GEAR: Readonly<Record<Keepsake, { pieces: readonly GearPiece[]; swing?: { of: readonly GearPiece[]; at: readonly [number, number]; by: number; soft: number }; /** 핍의 표시(나침반 · 조개 장식)를 다시 위에 */ keep?: readonly GearPiece[]; hides?: string }>> = {
  conch: { pieces: ['cordL', 'cordR', 'conch'], swing: { of: ['conch'], at: [808, 1196], by: 1, soft: 90 } },
  pencil: { pieces: ['pencil'] },
  bell: { pieces: ['loop', 'bell'], swing: { of: ['bell'], at: [806, 1430], by: 1.35, soft: 120 } },
  bag: { pieces: ['strap', 'bag'], keep: ['compass'], swing: { of: ['bag'], at: [1176, 1420], by: 0.6, soft: 70 } },
  cap: { pieces: ['cap'], keep: ['pom'], hides: 'beanie' },
  cape: { pieces: ['cape', 'collar', 'clasp'], swing: { of: ['cape'], at: [963, 1010], by: 0.45, soft: 46 } },
}
export function gearTexture(PIXI: SceneContext['PIXI'], sheet: Texture, n: GearPiece): Texture { const p = PIECES[n]; return new PIXI.Texture({ source: sheet.source, frame: new PIXI.Rectangle(p.x, p.y, p.w, p.h) }) }
/** 물건 하나를 통째로(건네주는 동안 · 걸이). 원점은 물건의 가운데, 단위는 조립 판 */
export function looseKeepsake(PIXI: SceneContext['PIXI'], sheet: Texture, k: Keepsake, /** 걸이에서는 줄 없이 */ bare = false): Container {
  const box = new PIXI.Container(), names = (k === 'conch' && !bare) || k === 'cap' || k === 'cape' ? GEAR[k].pieces : [k as GearPiece], x = names.map(n => PIECES[n].c[0]), y = names.map(n => PIECES[n].c[1]), cx = k === 'cape' ? 963 : x[x.length - 1], cy = k === 'cape' ? 1300 : y[y.length - 1]
  for (const n of names) { const s = new PIXI.Sprite(gearTexture(PIXI, sheet, n)); s.anchor.set(0.5); s.scale.set(1 / atlas.scale); s.position.set(PIECES[n].c[0] - cx, PIECES[n].c[1] - cy); box.addChild(s) }
  return box
}
/** 한가운데서 가장 긴 쪽(조립 판) */
export const KEEPSAKE_SIZE: Readonly<Record<Keepsake, number>> = { conch: 300, pencil: 600, bell: 182, bag: 262, cap: 850, cape: 1030 }

type Rig = { view: Container; joint: (n: string) => Container; /** 지금 입고 있는 몸의 단계 */ stage: () => Stage; /** 지금의 뼈대 */ body: () => Body; who: () => Who; /** 모자를 쓰면 제 모자나 볏을 감춘다 */ hat: (on: boolean) => void; data: { parts: Record<string, { joint: number[] }> } }
export type Worn = {
  /** 프레임마다 한 번: 몸이 움직인 만큼 매달린 것이 늦게 따라온다 */ sway: () => void
  /** 지니는 것을 바꾼다 */ wear: (list: readonly Keepsake[]) => void
  /** 막 받은 것이 자리에 붙는 만큼(0 = 아직 없다 · 1 = 붙었다) */ grow: (k: Keepsake, v: number) => void
  list: () => readonly Keepsake[]
  /** 몸의 단계가 바뀌었다: 같은 것을 그 몸에 맞게 다시 입힌다 */ refit: () => void
}
/** 무대 하나에 옷 한 벌. sheet 가 아직이면 받아서 입힌다(그동안은 지닌 것 없이 선다) */
export function wearGear(PIXI: SceneContext['PIXI'], rig: Rig, first: readonly Keepsake[] = wornKeepsakes(growthNow().islandsDone)): Worn {
  let on: { k: Keepsake; box: Container; hang: { c: Container; spring: Spring; by: number }[] }[] = [], list: readonly Keepsake[] = [], gone = false, heard = false
  const size = new Map<Keepsake, number>(), was = { x: 0, y: 0, r: 0, first: true }
  const spot = (joint: string, x: number, y: number) => { const st = rig.body(), S = frameData(st); if (S && joint === 'body') { const j = S.joint.body; return { x: x - j[0], y: y - j[1] } } const [px, py] = onPart(st, joint, x, y); return { x: px, y: py } }
  const build = (sheet: Texture) => {
    for (const o of on) for (const c of [o.box, ...o.hang.map(h => h.c)]) if (!c.destroyed) c.destroy({ children: true })
    on = []; const hung = frameData(rig.body()) !== null /* 둘째 · 셋째 무리는 이마(물안경 · 띠 · 보석)와 볏이 그 아이다: 모자는 쓰지 않고 가방에 건다 */; rig.hat(!hung && list.some(k => GEAR[k].hides === 'beanie'))
    for (const k of list) {
      const g = GEAR[k], made = { k, box: new PIXI.Container(), hang: [] as { c: Container; spring: Spring; by: number }[] }
      for (const n of [...g.pieces, ...(rig.who() === 'pip' ? g.keep ?? [] : [])]) {
        const at_ = n === 'cap' && hung, p = at_ ? { ...PIECES[n], joint: 'body', z: PIECES.bag.z + 1 } : PIECES[n], s: Sprite = new PIXI.Sprite(gearTexture(PIXI, sheet, n)), f = fitGear(rig.body(), n), at = spot(p.joint, f.x, f.y); s.anchor.set(0.5); s.scale.set(f.sx / atlas.scale, f.sy / atlas.scale)
        const holder = new PIXI.Container(); holder.zIndex = p.z
        if (g.swing?.of.includes(n)) { const q = pinGear(rig.body(), n, g.swing.at), pin = spot(p.joint, q[0], q[1]); holder.position.set(pin.x, pin.y); s.position.set(at.x - pin.x, at.y - pin.y); made.hang.push({ c: holder, spring: new Spring(0, { stiffness: g.swing.soft, damping: g.swing.soft ** 0.5 * 0.55 }), by: g.swing.by }) } else { holder.position.set(at.x, at.y) }
        holder.addChild(s); holder.label = `gear-${k}`; rig.joint(p.joint).addChild(holder); if (!made.hang.some(h => h.c === holder)) made.hang.push({ c: holder, spring: new Spring(0), by: 0 })
      }
      on.push(made)
    }
  }
  const dress = () => {
    if (gone || (!list.length && !on.length)) return
    if (!heard) { heard = true; rig.view.once('destroyed', () => { gone = true }) }
    const have = PIXI.Assets.get<Texture>(GEAR_ATLAS)
    if (have) { build(have); return }
    void PIXI.Assets.load<Texture>(GEAR_ATLAS).then(t => { if (!gone && !rig.view.destroyed) build(t) }, () => undefined)
  }
  list = [...first]; dress()
  return {
    list: () => list,
    wear(next) { if (next.length === list.length && next.every((k, i) => k === list[i])) return; list = [...next]; dress() },
    grow(k, v) { size.set(k, v) },
    refit: dress,
    sway() {
      // 몸의 옮김 · 기움을 한 프레임 앞과 견준다. 멈춘 화면이면 차이가 없어 흔들리지 않는다
      if (!on.length) return
      const v = rig.view, b = rig.joint('body').rotation + v.rotation, dx = was.first ? 0 : v.x - was.x, dy = was.first ? 0 : v.y - was.y, dr = was.first ? 0 : b - was.r; was.x = v.x; was.y = v.y; was.r = b; was.first = false
      const unit = Math.max(0.05, v.scale.y), push = Math.max(-6, Math.min(6, (dx * 0.0085 - dy * 0.003) / unit + dr * 24))
      for (const o of on) for (const h of o.hang) { if (h.by) { h.spring.target = 0; h.spring.velocity += push * h.by * 0.6; h.spring.step(1 / 60); h.c.rotation = Math.max(-0.7, Math.min(0.7, h.spring.value)) - b * 0.5 * Math.min(1, h.by) } const s = size.get(o.k) ?? 1; h.c.visible = s > 0.01; h.c.scale.set(Math.max(0.01, s)) }
    },
  }
}
