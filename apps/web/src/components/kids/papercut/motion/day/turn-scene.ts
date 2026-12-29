// apps/web/src/components/kids/papercut/motion/day/turn-scene.ts
// 활동과 활동 사이의 이음 — 지금의 「나」가 종이 한 장을 끌고 와 화면을 덮고, 그 뒤에서 다음 활동이 놓인 뒤 함께 지나간다. 무리마다 다르다.
//   첫 무리  풀 언덕이 아래에서 봉긋 솟고, 그 위에서 폴짝 뛴다. 언덕이 도로 내려간다
//   둘째     지도를 끌며 왼쪽에서 오른쪽으로 달린다. 지도의 앞이 화면을 덮고, 뒤가 지나가면 다음 활동이다
//   셋째     별이 박힌 큰 천을 한 손으로 비스듬히 휘둘러 펴고, 천이 가던 쪽으로 넘어간다
// 덮고 여는 데 모두 0.56초(앞의 톱니문은 0.8초). 세는 것 · 상 · 글이 없다.
import type { Container, Sprite, Texture } from 'pixi.js'
import { BODY_RIG, makeBodyKit } from '../body/parts'
import { EASE, Tweens } from '../castle/tweens'
import { seeded } from '../core'
import { artSheet, BODY_SHEET } from '../grow/cast'
import { leadNow } from '../grow/growth'
import { clamp, hump, moveArm, step, stance } from '../grow/stances'
import type { SceneContext, SceneHandle } from '../PixiStage'
import { pipRig } from '../rig/pip-rig'
import { animeNow } from '../world/anime'

export type TurnHandle = SceneHandle & { run: (onCovered: () => void | Promise<void>) => Promise<void> }
export const TURN_S = { cover: 0.27, open: 0.29 } as const
/** 움직임 줄이기: 무리의 빛깔 한 장이 옅게 떴다 걷힌다 */
export const TURN_STILL_S = 0.14
export type TurnKind = 'hill' | 'map' | 'cloth'
export const TURN_OF: Readonly<Record<1 | 2 | 3, TurnKind>> = { 1: 'hill', 2: 'map', 3: 'cloth' }
const P = '/kids/papercut', ART: Record<TurnKind, string[]> = { hill: [`${P}/prop-grass.webp`, `${P}/prop-flower.webp`], map: [`${P}/map-island-4.webp`, `${P}/map-island-5.webp`, `${P}/map-boat.webp`], cloth: [`${P}/prop-star.webp`] }
const GRAIN = `${P}/paper-grain.webp`, FLAT: Record<TurnKind, number> = { hill: 0x8fc93a, map: 0xf3e2b8, cloth: 0x2e3a78 }

/** 판이 화면을 다 덮는가를 재는 값: 판은 화면보다 이만큼 크다(모서리 장식 몫) */
export const TURN_EDGE = 200

/** 판이 놓이는 자리. t 0 = 화면 밖 · 1 = 다 덮음 · 2 = 지나감. 덮은 순간(1)에는 장식 모서리가 모두 화면 밖이다 */
export function turnAt(kind: TurnKind, t: number, w: number, h: number, u: number): { x: number; y: number } {
  const e = TURN_EDGE * u, on = clamp(t), off = clamp(t - 1)
  if (kind === 'hill') return { x: 0, y: (h + e) * (1 - EASE.out(on)) + (h + e) * EASE.in(off) }
  return { x: (w + e) * (EASE.out(on) - 1 + EASE.in(off)), y: 0 }
}

export async function buildTurnScene(ctx: SceneContext): Promise<TurnHandle> {
  const { PIXI, root, size, reduced } = ctx, who = leadNow(), sheet = artSheet(who) ? [artSheet(who)!] : []
  await PIXI.Assets.load([BODY_SHEET, GRAIN, ...sheet])
  const drape = animeNow(who); const tex = (u: string) => PIXI.Assets.get<Texture>(u), tw = new Tweens(false), R = pipRig(PIXI, BODY_RIG, makeBodyKit(PIXI, tex(BODY_SHEET)).sprite, 380, who), kind = TURN_OF[R.stage()], art = drape ? [`${P}/anime/bg/turn-${kind === 'hill' ? 'meadow' : 'cloth'}.webp`] : ART[kind]
  await PIXI.Assets.load(art)
  const layer = new PIXI.Container(), man = new PIXI.Container(), shade = new PIXI.Graphics().ellipse(0, 0, 96, 15).fill({ color: 0x1d2a14, alpha: 0.24 }); layer.addChild(shade); man.addChild(R.view); layer.visible = false; root.addChild(layer)
  let panel: Sprite | null = null, made = '', t = 0, clock = 0
  const unit = (w: number, h: number) => Math.max(w / 1280, h / 800)
  /** 판은 한 번 그려 한 장으로 찍어 둔다. 전환하는 동안은 그 한 장만 옮긴다 */
  const bake = (w: number, h: number) => {
    const key = `${w}x${h}`; if (made === key) return; made = key
    const rnd = seeded(who.length * 7 + 5), u = unit(w, h), e = TURN_EDGE * u, c = new PIXI.Container(), W = w + e * 2, H = h + e * 2, g = new PIXI.Graphics(), pic = (url: string, x: number, y: number, wide: number, r = 0) => { const s = new PIXI.Sprite(tex(url)); s.anchor.set(0.5, 0.95); s.scale.set((wide * u) / s.texture.width); s.position.set(x, y); s.rotation = r; return s }
    const wave = (y0: number, high: number, len: number, ph: number) => { const a: number[] = []; for (let x = 0; x <= W + 24; x += 24) a.push(x, y0 - high * Math.sin(x / (len * u) + ph) - high * 0.4 * Math.sin(x / (len * 0.43 * u) + ph * 2)); return a }
    const grain = (mask: Container, tint: number, a: number) => { const s = new PIXI.TilingSprite({ texture: tex(GRAIN), width: W, height: H }); s.tileScale.set(u); s.blendMode = 'multiply'; s.tint = tint; s.alpha = a; s.mask = mask; return s }
    if (drape) { // 새 그림: 풀밭이나 천 한 장이 물결치는 가장자리로 지나간다
      const s = new PIXI.Sprite(tex(art[0])), z = Math.max(W / s.texture.width, (kind === 'hill' ? H * 1.75 : H) / s.texture.height); s.scale.set(z); s.position.set((W - s.texture.width * z) / 2, kind === 'hill' ? H - s.texture.height * z : (H - s.texture.height * z) / 2)
      const side = (x: number, d: number) => { const a: number[] = []; for (let i = 0; i <= 40; i++) { const y = (H * i) / 40; a.push(x + d * 26 * u * Math.sin(i * 0.5) + 0.1 * (H / 2 - y), y) } return a }, back = (a: number[]) => { const b: number[] = []; for (let i = a.length - 2; i >= 0; i -= 2) b.push(a[i], a[i + 1]); return b }
      const line = kind === 'hill' ? wave(e * 0.4, 26 * u, 230, 0.6) : null, shape = line ? [...line, W + 24, H, 0, H] : [...side(e * 0.45, -1), ...back(side(W - e * 0.45, 1))], cutter = new PIXI.Graphics().poly(shape).fill(0xffffff); s.mask = cutter
      c.addChild(new PIXI.Graphics().poly(shape.map((v, i) => (line ? (i % 2 ? v - 12 * u : v) : i % 2 ? v : v + (i < shape.length / 2 ? -14 : 14) * u))).fill({ color: 0x4a2030, alpha: 0.24 }), s, cutter, new PIXI.Graphics().poly(line ?? shape, !line).stroke({ width: 7 * u, color: line ? 0xf0ff9e : 0xffe9a8, alpha: 0.9 }))
    } else if (kind === 'hill') {
      const rows: [number, number, number, number][] = [[0.36, 0x4f9a34, 210, 0.4], [0.56, 0x67ae35, 260, 1.9], [0.8, 0x7fbf38, 330, 3.2], [2.5, 0x8cc83a, 420, 0.9], [4.1, 0x99d040, 380, 2.4]] // 뒤 언덕부터 세 겹. 겹마다 밑에 그림자
      rows.forEach(([y, col, len, ph], i) => {
        const line = wave(e * y, 24 * u, len, ph), hill = (dy: number) => [...line.map((v, j) => (j % 2 ? v + dy : v)), W + 24, H, 0, H]
        c.addChild(new PIXI.Graphics().poly(hill(-9 * u)).fill({ color: 0x24531a, alpha: 0.22 }), new PIXI.Graphics().poly(hill(0)).fill(col), new PIXI.Graphics().poly(line, false).stroke({ width: 5 * u, color: 0xd6ef8e, alpha: 0.55 }))
        for (let k = 0; k < 7; k++) { const x = W * ((k + 0.3 + i * 0.37) / 7), at = line[Math.min(line.length - 1, Math.round(x / 24) * 2 + 1)] + 12 * u; if ((k + i) % 3 === 0) c.addChild(pic(art[1], x, at, 54 + i * 8, 0.08 * (k % 2 ? 1 : -1))); else if ((k + i) % 3 === 1) c.addChild(pic(art[0], x, at, 70 + i * 10)) }
      })
      for (let i = 0; i < 90; i++) g.roundRect(W * rnd(), e * 1.3 + (H - e * 1.3) * rnd(), (14 + 14 * rnd()) * u, 5 * u, 2.5 * u).fill({ color: rnd() < 0.5 ? 0xd2ec86 : 0x4f8f2c, alpha: 0.42 })
      const under = new PIXI.Graphics().poly([...wave(e * 0.36, 24 * u, 210, 0.4), W + 24, H, 0, H]).fill(0xffffff); c.addChild(g, under, grain(under, 0xf0f5d8, 0.6))
    } else if (kind === 'map') {
      // 앞과 뒤가 뜯긴 종이. 접었던 금 다섯, 섬 둘과 빨간 바느질 길
      const edge = (x: number, d: number) => { const a: number[] = []; for (let i = 0; i <= 26; i++) a.push(x + d * (i % 2 ? 13 : 0) * u + d * 9 * u * Math.sin(i * 1.7), (H * i) / 26); return a }, rev = (a: number[]) => { const b: number[] = []; for (let i = a.length - 2; i >= 0; i -= 2) b.push(a[i], a[i + 1]); return b }
      const l = edge(e * 0.55, -1), r = edge(W - e * 0.55, 1), body = new PIXI.Graphics().poly([...l, ...rev(r)]).fill(FLAT.map)
      c.addChild(new PIXI.Graphics().poly([...l.map((v, i) => (i % 2 ? v : v - 14 * u)), ...rev(r.map((v, i) => (i % 2 ? v : v + 14 * u)))]).fill({ color: 0x4a3518, alpha: 0.24 }), new PIXI.Graphics().poly([...l.map((v, i) => (i % 2 ? v : v - 5 * u)), ...rev(r.map((v, i) => (i % 2 ? v : v + 5 * u)))]).fill(0xfffaf0), body)
      for (let i = 0; i < 6; i++) { const x = W * (i / 6); g.rect(x, 0, W / 12, H).fill({ color: 0xc89a55, alpha: 0.13 }); g.rect(x + W / 12 - 2 * u, 0, 4 * u, H).fill({ color: 0x9a7038, alpha: 0.2 }) }
      for (let i = 0; i < 5; i++) { const y = H * (0.16 + i * 0.17); const line: number[] = []; for (let x = 0; x <= W; x += 30) line.push(x, y + 13 * u * Math.sin(x / (120 * u) + i * 2)); g.poly(line, false).stroke({ width: 5 * u, color: 0x74b9c0, alpha: 0.42 }) }
      g.mask = body; const body2 = new PIXI.Graphics().poly([...l, ...rev(r)]).fill(0xffffff)
      for (let i = 0; i < 24; i++) { const k = i / 23, x = W * (0.2 + 0.6 * k), y = H * (0.66 - 0.3 * k + 0.09 * Math.sin(k * 7)), a = Math.atan2(-0.3 * H + 0.63 * H * Math.cos(k * 7), 0.6 * W); c.addChild(new PIXI.Graphics().roundRect(-14 * u, -4 * u, 28 * u, 8 * u, 4 * u).fill(0xd9503f)); const d = c.children[c.children.length - 1]; d.position.set(x, y); d.rotation = a }
      c.addChildAt(g, 3); c.addChild(pic(art[0], W * 0.21, H * 0.76, 300), pic(art[1], W * 0.8, H * 0.46, 290), pic(art[2], W * 0.47, H * 0.36, 130, -0.06), body2, grain(body2, 0xf2dfc0, 0.5))
    } else {
      // 한 귀에서 비스듬히 펴지는 밤하늘 천: 부드러운 주름, 금실 두 줄, 종이별
      const cut = (x: number, d: number, off = 0) => { const a: number[] = []; for (let i = 0; i <= 40; i++) { const y = (H * i) / 40; a.push(x + off * d + d * 20 * u * Math.sin(i * 0.62) + 0.13 * (H / 2 - y), y) } return a }, rev = (a: number[]) => { const b: number[] = []; for (let i = a.length - 2; i >= 0; i -= 2) b.push(a[i], a[i + 1]); return b }
      const shape = (o: number) => [...cut(e * 0.45, -1, o), ...rev(cut(W - e * 0.45, 1, o))], body = new PIXI.Graphics().poly(shape(0)).fill(FLAT.cloth)
      c.addChild(new PIXI.Graphics().poly(shape(16 * u)).fill({ color: 0x10163a, alpha: 0.3 }), new PIXI.Graphics().poly(shape(7 * u)).fill(0xe9b949), body)
      for (let i = 0; i < 9; i++) { const x = W * ((i + 0.3) / 9), a: number[] = [], b: number[] = []; for (let j = 0; j <= 20; j++) { const y = (H * j) / 20, s = 26 * u * Math.sin(j * 0.34 + i); a.push(x + s, y); b.unshift(x + s + (42 + 22 * Math.sin(j * 0.2 + i * 2)) * u, y) } const flat: number[] = [...a]; for (let j = 20; j >= 0; j--) { const y = (H * j) / 20, s = 26 * u * Math.sin(j * 0.34 + i); flat.push(x + s + (42 + 22 * Math.sin(j * 0.2 + i * 2)) * u, y) } g.poly(flat).fill({ color: i % 2 ? 0x141b4a : 0x5b6cc0, alpha: i % 2 ? 0.3 : 0.24 }) }
      const inner = new PIXI.Graphics().poly(shape(0)).fill(0xffffff); g.mask = inner; c.addChild(g, inner)
      for (const o of [-24, -36]) for (const line of [cut(e * 0.45, -1, o * u), cut(W - e * 0.45, 1, o * u)]) for (let i = 0; i < line.length / 2 - 1; i++) { const [x0, y0, x1, y1] = line.slice(i * 2, i * 2 + 4); c.addChild(new PIXI.Graphics().poly([x0, y0, x0 + (x1 - x0) * 0.6, y0 + (y1 - y0) * 0.6], false).stroke({ width: 4 * u, color: 0xf3cf6d, alpha: 0.95, cap: 'round' })) }
      for (let i = 0; i < 35; i++) { const x = W * (0.17 + 0.66 * ((i % 7) + 0.15 + 0.7 * rnd()) / 7), y = H * ((Math.floor(i / 7) + 0.15 + 0.7 * rnd()) / 5); c.addChild(pic(art[0], x, y + 20 * u, i % 8 === 3 ? 78 : i % 3 === 0 ? 44 : 22, i)) } // 고르게 흩는다: 일곱 칸 다섯 줄에 하나씩
      const m2 = new PIXI.Graphics().poly(shape(0)).fill(0xffffff); c.addChild(m2, grain(m2, 0xe4e6ff, 0.55))
    }
    const shot = ctx.app.renderer.generateTexture({ target: c, frame: new PIXI.Rectangle(0, 0, W, H), resolution: 1 }); c.destroy({ children: true })
    panel?.destroy({ texture: true, textureSource: true }); panel = new PIXI.Sprite(shot); layer.addChildAt(panel, 0); if (!man.parent) layer.addChild(man)
  }
  const draw = () => {
    if (!panel) return
    const { w, h } = size(), u = unit(w, h), e = TURN_EDGE * u, at = turnAt(kind, t, w, h, u), k = (380 / BODY_RIG.height), J = R.joint; panel.position.set(at.x - e, at.y - e * (kind === 'hill' ? 1.1 : 1))
    const hold = t >= 1 && t <= 1, breath = hold ? Math.sin(clock * 5) * 0.01 : 0
    if (kind === 'hill') { // 솟는 언덕에 튕겨 올라 한 번 폴짝, 내려가는 언덕과 함께 쏙
      const up = hump(clamp(t / 1.5)), o = step(R, t < 0.35 ? 8 : t < 1.35 ? 11 : 13), squash = t < 0.35 ? 0.12 * (1 - t / 0.35) : 0; if (t >= 0.35) R.face('happy'); R.act(drape ? (up > 0.12 ? 'air' : 'prepare') : null)
      R.view.position.set(o.x * k, o.y * k * 0.4); R.view.scale.set(k * (1 + squash), k * (1 - squash + breath)); man.position.set(w / 2, Math.min(h * 0.86, h * 0.86) + at.y * 0.94 - 150 * u * up); man.rotation = 0.1 * Math.sin(t * Math.PI)
    } else if (kind === 'map') { // 지도 끝을 한 손에 쥐고 달린다
      const o = step(R, (t * 6) % 8, true); R.front('arm-upper-l', true); moveArm(R, 'l', 1.35, 0.1, 1); R.hand('l', 'fist'); R.face('smile')
      R.view.position.set(o.x * k, o.y * k); R.view.scale.set(k); man.position.set(-240 * u + (w + 480 * u) * (t < 1 ? 0.5 * EASE.out(t) : 0.5 + 0.5 * EASE.in(t - 1)), h * 0.9); man.rotation = 0.04
    } else { // 몸을 낮췄다가 한 손으로 크게 휘두르고, 그 손이 지나간 쪽을 본다
      const a = clamp(t / 2); stance(R, 'idle'); R.front('arm-upper-r', true); R.front('arm-upper-l', true)
      moveArm(R, 'r', -0.5 - 2 * EASE.inOut(clamp(a * 1.5)), -0.2, 1); R.hand('r', 'open'); moveArm(R, 'l', 0.55 + 0.3 * a, -0.5, 1); R.hand('l', 'soft'); J('body').rotation += 0.1 - 0.2 * a; J('head').rotation += -0.08 + 0.16 * a; R.turn(-0.6 + 1.3 * a); R.face(t > 0.8 ? 'smile' : 'calm')
      const out = t < 1 ? 1 - EASE.out(t) : EASE.in(t - 1), d = t < 1 ? -1 : 1; R.view.position.set(0, 0); R.view.scale.set(k, k * (1 + breath)); man.position.set(w / 2 + d * out * (w * 0.62 + 200 * u), h * 0.94 - d * out * h * 0.1); man.rotation = d * out * 0.14
    }
    man.scale.set(u); shade.scale.set(u * (kind === 'hill' ? 1 - 0.35 * hump(clamp(t / 1.5)) : 1)); shade.position.set(man.x, kind === 'hill' ? h * 0.875 + at.y * 0.94 : man.y + 4 * u)
  }
  { const { w, h } = size(); if (w && h && !reduced) bake(w, h) }
  return {
    urls: [BODY_SHEET, GRAIN, ...sheet, ...art], tick(dt) { clock += dt; tw.advance(dt); if (layer.visible) draw() }, destroy() { tw.clear(); panel?.texture.destroy(true) },
    async run(onCovered) {
      tw.clear(); const { w, h } = size()
      if (reduced) {
        const g = new PIXI.Graphics().rect(0, 0, w, h).fill(drape ? (kind === 'hill' ? 0x9fd04a : 0xe7b4dc) : FLAT[kind]); g.alpha = 0; root.addChild(g)
        await tw.run(TURN_STILL_S, k => { g.alpha = k }); await onCovered(); await tw.run(TURN_STILL_S, k => { g.alpha = 1 - k }); g.destroy(); return
      }
      bake(w, h); t = 0; layer.visible = true; draw()
      await tw.run(TURN_S.cover, k => { t = k }, EASE.linear); t = 1; await onCovered(); await tw.run(TURN_S.open, k => { t = 1 + k }, EASE.linear)
      layer.visible = false
    },
  }
}
