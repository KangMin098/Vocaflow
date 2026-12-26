// apps/web/src/components/kids/papercut/motion/castle/parts.ts
// 성·블록 부품 열둘 — 그림은 한 장(castle-atlas)에서 오리고, 동작은 이름으로 부른다. 놀이·연출·전환이 같은 부품을 쓴다.
// 그림 만드는 법: art-src/game/castle/make_castle.py(코드로 오린 종이, 외부 자산 없음)
import type { Container, Sprite, Texture } from 'pixi.js'
import type { SceneContext } from '../PixiStage'
import atlas from './castle-atlas.json'
import type { PartSpec } from './sequence'
import { EASE, type Tweens } from './tweens'

export type FrameName = keyof typeof atlas.frames
export type Frames = Record<FrameName, Texture>

/** 부품 목록: 할 수 있는 동작과 쓰기로 정한 자리(설계 §0-4 — 셋 이상) */
export const CASTLE_PARTS = {
  'castle.wall': { moves: ['rest', 'fold'], uses: ['learn', 'growth', 'event'] },
  'castle.gate': { moves: ['rest', 'tap', 'open', 'close'], uses: ['learn', 'growth', 'transition'] },
  'castle.tower': { moves: ['rest', 'rise'], uses: ['learn', 'growth', 'event'] },
  'castle.roof': { moves: ['rest', 'rise'], uses: ['learn', 'growth', 'event'] },
  'castle.window': { moves: ['rest', 'light'], uses: ['learn', 'growth', 'event'] },
  'castle.flag': { moves: ['rest', 'raise'], uses: ['learn', 'growth', 'event'] },
  'castle.lantern': { moves: ['rest', 'light'], uses: ['learn', 'story', 'event'] },
  'bridge.plank': { moves: ['rest', 'fall', 'land'], uses: ['learn', 'growth', 'transition'] },
  'bridge.pier': { moves: ['rest'], uses: ['learn', 'growth', 'transition'] },
  'block.step': { moves: ['rest', 'land'], uses: ['learn', 'story', 'growth'] },
  'block.ledge': { moves: ['rest'], uses: ['learn', 'story', 'event'] },
  'paper.box': { moves: ['rest', 'tap', 'open'], uses: ['learn', 'story', 'event'] },
} as const satisfies Record<string, PartSpec>

/** 시간표가 부를 수 있는 것 = 부품 + 핍 */
export const STAGE_CATALOG: Record<string, PartSpec> = {
  ...CASTLE_PARTS,
  sky: { moves: ['dusk'], uses: ['learn', 'growth', 'event'] },
  pip: { moves: ['walk', 'run', 'startle', 'cheer'], uses: ['learn', 'story', 'growth'] },
}

export function cutFrames(PIXI: SceneContext['PIXI'], sheet: Texture): Frames {
  const out = {} as Frames
  for (const [name, f] of Object.entries(atlas.frames) as [FrameName, { x: number; y: number; w: number; h: number }][]) {
    out[name] = new PIXI.Texture({ source: sheet.source, frame: new PIXI.Rectangle(f.x, f.y, f.w, f.h) })
  }
  return out
}

export type Kit = {
  PIXI: SceneContext['PIXI']
  tex: Frames
  tw: Tweens
  /** 그림 단위(1 = 장면 1칸)의 스프라이트. ax·ay 는 여백을 뺀 그림 기준 0~1 */
  sprite: (name: FrameName, ax?: number, ay?: number) => Sprite
}

export function makeKit(PIXI: SceneContext['PIXI'], tex: Frames, tw: Tweens): Kit {
  const sprite = (name: FrameName, ax = 0.5, ay = 1) => {
    const f = atlas.frames[name]
    const s = new PIXI.Sprite(tex[name])
    const pad = f.pad * atlas.scale
    s.anchor.set((pad + (f.w - 2 * pad) * ax) / f.w, (pad + (f.h - 2 * pad) * ay) / f.h)
    s.scale.set(1 / atlas.scale)
    return s
  }
  return { PIXI, tex, tw, sprite }
}
const U = 1 / atlas.scale

/** 상자: 흰 종이에 색을 입힌다. open 은 뚜껑이 튀어 오른다. */
export function makeBox(kit: Kit, tint: number, scale = 1) {
  const view = new kit.PIXI.Container()
  const body = kit.sprite('boxBody'), lid = kit.sprite('boxLid', 0.5, 1)
  body.tint = tint; lid.tint = tint
  lid.y = -74
  const inside = new kit.PIXI.Container()
  inside.y = -44
  view.addChild(inside, body, lid)
  view.scale.set(scale)
  return {
    view, inside, height: 104 * scale,
    async open(): Promise<void> {
      await kit.tw.run(0.12, k => { view.scale.y = scale * (1 - 0.12 * k) })
      void kit.tw.run(0.18, k => { view.scale.y = scale * (0.88 + 0.12 * k) }, EASE.back)
      await kit.tw.run(0.42, k => { lid.y = -74 - 92 * k; lid.rotation = 0.9 * k; lid.x = 46 * k; lid.alpha = k < 0.7 ? 1 : (1 - k) / 0.3 }, EASE.out)
    },
  }
}

/** 성 한 채: 벽 · 문 · 탑 둘 · 지붕 둘 · 창 넷 · 깃발 둘 */
export function makeCastle(kit: Kit) {
  const { PIXI, tw } = kit
  const view: Container = new PIXI.Container()
  const windows: { off: Sprite; on: Sprite; glow: Sprite }[] = []
  const shaded: Sprite[] = []
  const flags: { holder: Container; cloth: Sprite }[] = []
  const addWindow = (x: number, y: number) => {
    const off = kit.sprite('windowOff', 0.5, 0.5), on = kit.sprite('windowOn', 0.5, 0.5), glow = new PIXI.Sprite(kit.tex.glow)
    for (const s of [off, on]) s.position.set(x, y)
    glow.anchor.set(0.5); glow.position.set(x, y); glow.scale.set(1.0); glow.blendMode = 'add'; glow.alpha = 0; on.alpha = 0
    view.addChild(off, on, glow)
    windows.push({ off, on, glow })
  }
  for (const side of [-1, 1]) {
    const x = side * 178
    for (let i = 0; i < 2; i++) { const t = kit.sprite('tower'); t.position.set(x, -124 * i); view.addChild(t); shaded.push(t) }
    const holder = new PIXI.Container()
    holder.position.set(x, -370)
    const pole = kit.sprite('pole'), cloth = kit.sprite('flag', 0, 0.5)
    pole.y = 10; cloth.position.set(3, -48); cloth.scale.set(U)
    cloth.y = -14
    holder.addChild(pole, cloth)
    const roof = kit.sprite('roof'); roof.position.set(x, -246)
    view.addChild(holder, roof); shaded.push(pole, cloth, roof)
    flags.push({ holder, cloth })
  }
  const wall = kit.sprite('wall'); view.addChild(wall); shaded.push(wall)
  const light = new PIXI.Sprite(kit.tex.glow); light.anchor.set(0.5); light.position.set(0, -92); light.scale.set(2.1, 2.6); light.blendMode = 'add'; light.alpha = 0
  view.addChild(light)
  const left = kit.sprite('gateL', 0, 1), right = kit.sprite('gateR', 1, 1)
  left.x = -66; right.x = 66
  view.addChild(left, right); shaded.push(left, right)
  addWindow(-178, -188); addWindow(-113, -142); addWindow(113, -142); addWindow(178, -188)
  const setGate = (k: number) => { left.scale.x = right.scale.x = U * (1 - 0.8 * k); left.skew.y = -0.1 * k; right.skew.y = 0.1 * k; light.alpha = 0.75 * k }
  return {
    view, windows,
    dusk: (tint: number) => { for (const s of shaded) s.tint = tint },
    gate: (open: boolean, instant: boolean) => { if (instant) { setGate(open ? 1 : 0); return Promise.resolve() } return tw.run(0.9, k => setGate(open ? k : 1 - k), EASE.inOut) },
    light: (n: number, instant: boolean) => {
      const w = windows[n]
      if (!w) return Promise.resolve()
      if (instant) { w.on.alpha = 1; w.glow.alpha = 0.7; return Promise.resolve() }
      return tw.run(0.3, k => { w.on.alpha = k; w.glow.alpha = k * 0.7 }, EASE.out)
    },
    raise: (n: number, instant: boolean) => {
      const f = flags[n]
      if (!f) return Promise.resolve()
      if (instant) { f.cloth.y = -56; return Promise.resolve() }
      return tw.run(0.55, k => { f.cloth.y = -14 - 42 * k }, EASE.back)
    },
    /** 깃발만 늘 흔들린다(듣는 동안 절반) */
    sway: (now: number, amount: number) => { flags.forEach((f, i) => { f.cloth.skew.y = Math.sin(now * 2.4 + i) * 0.09 * amount; f.cloth.scale.x = U * (1 - 0.05 * amount * (1 + Math.sin(now * 3.1 + i * 2)) / 2) }) },
  }
}

export function makeLantern(kit: Kit) {
  const view = new kit.PIXI.Container()
  const off = kit.sprite('lanternOff'), on = kit.sprite('lanternOn'), glow = new kit.PIXI.Sprite(kit.tex.glow)
  glow.anchor.set(0.5); glow.y = -90; glow.scale.set(1.3); glow.blendMode = 'add'; glow.alpha = 0; on.alpha = 0
  view.addChild(off, on, glow)
  return { view, light: (instant: boolean) => { if (instant) { on.alpha = 1; glow.alpha = 0.6; return Promise.resolve() } return kit.tw.run(0.35, k => { on.alpha = k; glow.alpha = 0.6 * k }, EASE.out) } }
}
