// apps/web/src/components/kids/papercut/motion/castle/pip-actor.ts
// 핍 배우 — 걷기·뛰기 시트(4×4)와 앉기·환호 그림. 놀이와 큰 순간이 같은 배우를 쓴다.
import type { Container, Sprite, Texture } from 'pixi.js'
import type { SceneContext } from '../PixiStage'
import { dressActor } from '../grow/dress-actor'
import { BODY_RIG, makeBodyKit } from '../body/parts'
import { artSheet, BODY_SHEET, type Who } from '../grow/cast'
import { leadNow } from '../grow/growth'
import { sitting, stance, step } from '../grow/stances'
import { layeredOf } from '../rig/layered-art'
import { pipRig, type PipRig } from '../rig/pip-rig'
import type { PoseName } from '../grow/still-gear'

export type PipActor = {
  view: Container
  /** 빛깔(tint)과 기울기를 주는 곳 */ body: { tint: number }
  /** 지금 앉아 있나 */ sitting: () => boolean
  set: (mode: 'stand' | 'walk' | 'run') => void
  cue?: (pose: 'surprise' | 'think' | 'point' | null) => void
  cell: (i: number) => void
  sit: () => void
  cheer: () => void
  tick: (dt: number, now: number) => void
}

/** 핍을 만드는 함수를 돌려준다(h = 키, 장면 단위) */
export function pipMaker(PIXI: SceneContext['PIXI'], art: { sheet: Texture; sit: Texture; cheer: Texture }, reduced: boolean, who: Who = leadNow()): (h: number) => PipActor {
  if (who !== 'pip' || layeredOf(who)) return h => jointed(PIXI, who, h, reduced)
  const cw = art.sheet.width / 4, ch = art.sheet.height / 4
  const cells = Array.from({ length: 16 }, (_, i) => new PIXI.Texture({ source: art.sheet.source, frame: new PIXI.Rectangle((i % 4) * cw, Math.floor(i / 4) * ch, cw, ch) }))
  return h => {
    const view = new PIXI.Container(), body: Sprite = new PIXI.Sprite(cells[15]); let down = false
    const still = (sit: boolean) => { down = sit; const t = sit ? art.sit : art.cheer; body.texture = t; body.anchor.set(0.5, sit ? 0.99 : 0.983); body.scale.set((h * (sit ? 0.88 : 1.04)) / t.height); worn?.pose(sit ? 'pip-sit' : 'pip-pose-cheer'); worn?.follow() }
    const cell = (i: number) => { down = false; body.texture = cells[i]; body.anchor.set(0.5, 322 / 341); body.scale.set(h / 294); worn?.pose(`cell-${i}` as PoseName); worn?.follow() }
    view.addChild(body)
    const worn = dressActor(PIXI, view, body)
    cell(15)
    let mode: 'stand' | 'walk' | 'run' | 'hold' = 'stand', t = 0
    return {
      view, body, sitting: () => down,
      set(m) { if (mode !== m) t = 0; mode = m; if (m === 'stand') cell(15) },
      cell(i) { mode = 'hold'; cell(i) },
      sit() { mode = 'hold'; still(true) },
      cheer() { mode = 'hold'; still(false) },
      tick(dt, now) {
        t += dt
        if (mode === 'walk') cell(Math.floor(t * 12) % 8)
        else if (mode === 'run') { cell(Math.floor(t * 22) % 8); body.rotation = 0.14; body.y = -Math.abs(Math.sin(t * 17)) * 10; worn?.follow(); return }
        body.rotation = 0; body.y = 0
        if (mode === 'stand' && !reduced) body.scale.y = body.scale.x * (1 + 0.012 * Math.sin(now * 2.6))
        worn?.follow()
      },
    }
  }
}

/** 시트가 없는 주인공은 관절로 걷는다. 부르는 쪽은 시트 핍과 똑같이 부른다 */
function jointed(PIXI: SceneContext['PIXI'], who: Who, h: number, reduced: boolean): PipActor {
  const view = new PIXI.Container(), hold = new PIXI.Container(); view.addChild(hold); let P: PipRig | null = null, mode: 'stand' | 'walk' | 'run' | 'hold' = 'stand', t = 0, clock = 0, tint = 0xffffff, held: { sit?: boolean; cheer?: boolean; cell?: number } = { cell: 15 }
  const base = h / BODY_RIG.height
  let cue: string | null = null
  const draw = () => {
    if (!P) return
    const o = held.sit ? sitting(P) : held.cheer ? stance(P, 'cheer') : step(P, held.cell ?? 15, mode === 'run'), b = Math.sin(clock * 2.6), joy = P.act(held.cheer ? 'joy' : mode === 'run' ? Math.floor(clock * 7) % 2 ? 'run-a' : 'run-b' : mode === 'walk' ? Math.floor(clock * 5) % 2 ? 'walk-a' : 'walk-b' : cue) && !!held.cheer // 새 그림은 뛰어오른 채 멈추지 않고 두 손을 든다
    if (mode === 'stand' && !reduced) { P.joint('head').rotation += 0.015 * b; P.joint('tail').rotation += 0.06 * Math.sin(clock * 1.8); if (clock % 3.9 > 3.76) P.eyes(false) }
    P.view.position.set(o.x * base, (o.y - (held.cheer ? -70 : 0) + (joy ? 70 : 0)) * base); P.view.scale.set(base, base * (mode === 'stand' && !reduced ? 1 + 0.008 * b : 1)); P.view.rotation = o.r + (mode === 'run' ? 0.1 : 0)
  }
  const make = (sheet: Texture) => { if (view.destroyed) return; P = pipRig(PIXI, BODY_RIG, makeBodyKit(PIXI, sheet).sprite, h, who); P.view.tint = tint; hold.addChild(P.view); draw() }
  const urls = [BODY_SHEET, ...(artSheet(who) ? [artSheet(who)!] : [])]; if (urls.every(u => PIXI.Assets.get<Texture>(u))) make(PIXI.Assets.get<Texture>(BODY_SHEET)); else void PIXI.Assets.load<Texture>(urls).then(() => make(PIXI.Assets.get<Texture>(BODY_SHEET)), () => undefined)
  return {
    view, cue(pose) { cue = pose }, body: { get tint() { return tint }, set tint(v: number) { tint = v; if (P) P.view.tint = v } }, sitting: () => !!held.sit,
    set(m) { if (mode !== m) t = 0; mode = m; if (m === 'stand') { held = { cell: 15 }; draw() } },
    cell(i) { mode = 'hold'; held = { cell: i }; draw() }, sit() { mode = 'hold'; held = { sit: true }; draw() }, cheer() { mode = 'hold'; held = { cheer: true }; draw() },
    tick(dt, now) { t += dt; clock = now; if (mode === 'walk') held = { cell: (t * 12) % 8 }; else if (mode === 'run') held = { cell: (t * 18) % 8 }; draw() },
  }
}
