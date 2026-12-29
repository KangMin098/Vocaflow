// apps/web/src/components/kids/papercut/motion/story/book-scene.ts
// 친구 책의 여닫기 — open: 책이 내려와 겉장과 쪽이 넘어가고, 그 친구를 만난 자리가 첫 쪽으로 번지며 둘이 쪽 위에 일어선다. done: 책을 마친 친구가 쪽에서 뛰어나와 주인공 곁에 서고 책이 덮인다.
// 글자도 말도 없다. 책 속의 글과 문항은 부모의 일이고, 여기서는 앞과 뒤의 짧은 움직임(5초 안)만 한다. 누르면 끝으로 간다.
import type { Graphics, Sprite, Texture } from 'pixi.js'
import { BODY_RIG, makeBodyKit } from '../body/parts'
import { ambientScale } from '../core'
import { artSheet, BODY_SHEET, type Who } from '../grow/cast'
import { react } from '../grow/react'
import { clamp, ease, hello, rest } from '../grow/stances'
import type { SceneContext, SceneHandle } from '../PixiStage'
import { arrive, keepVolume, leap } from '../principles'
import { extras } from '../rig/moves/extras'
import { newHeroesOn } from '../rig/layered-art'
import { habits } from '../world/habits'
import { pipRig } from '../rig/pip-rig'
import { fx as effect, fxUrl } from '../rig/fx'
import { BUDDY_ORDER, sheetArt, sheetBuddy, moveUrls } from '../rig/sheet-buddy'

/** 쪽 그림 넷이 와 있는 친구 책(D1). 여는 장면에서 넘어가는 쪽의 앞뒤에 보인다 */
export const PAGED: ReadonlySet<string> = new Set(['pip', 'tug', 'mip', 'tav', 'dov'])
export type BookMode = 'open' | 'done'
export const BOOK_S: Readonly<Record<BookMode, number>> = { open: 4.6, done: 4.8 }
const W = 1500, H = 900, HALF = 660, TOP = 820, Z = 0.86, SPINE = { x: 750, y: 470 }, LIGHT = '/kids/papercut/world/light.webp', DIR = '/kids/papercut/anime/book/'
const c = (s: number, a: number, b: number): number => clamp((s - a) / (b - a))
/** 초 → 마디. 여는 길: 내려옴 · 겉장 · 쪽 둘 · 번짐 · 둘이 일어섬 · 인사 · 다가감 */
export const openBeats = (s: number) => ({ fall: c(s, 0, 0.75), cover: ease(c(s, 0.95, 1.6)), leaf: [ease(c(s, 1.35, 2.05)), ease(c(s, 1.65, 2.35))] as const, spread: ease(c(s, 2.1, 2.8)), rise: [c(s, 2.45, 2.95), c(s, 2.7, 3.2)] as const, hi: c(s, 3.2, 4.4), near: ease(c(s, 3.5, 4.6)) })
/** 마친 길: 알아차림 · 뛰어나옴 · 책이 덮임 · 함께 기뻐함 */
export const doneBeats = (s: number) => ({ wow: c(s, 0.25, 0.85), out: c(s, 0.85, 1.75), shut: ease(c(s, 1.85, 2.6)), glad: c(s, 2.2, 3.5), hi: c(s, 3.5, 4.7) })
/** 책장 하나가 넘어가는 모양(0 오른쪽 → 1 왼쪽) */
export const leafAt = (u: number): { sx: number; skew: number; sy: number } => { const a = Math.PI * u; return { sx: Math.cos(a), skew: -0.2 * Math.sin(a), sy: 1 + 0.05 * Math.sin(a) } }

export type BookHandle = SceneHandle & { skip: () => void }
export async function buildBook({ PIXI, root, size, reduced }: SceneContext, input: { mode: BookMode; who: Who; friend: string; /** 자란 모습의 책(둘째 책) */ grown?: boolean; onSound?: (n: 'swish' | 'lift' | 'chime' | 'tap' | 'finish') => void; onEnd?: () => void }): Promise<BookHandle> {
  const { mode, who } = input, art = sheetArt(input.friend, input.grown ? 'b' : 'a'), island = Math.min(6, Math.max(1, Math.ceil((BUDDY_ORDER.indexOf(input.friend as never) + 1) / 5))), sky = `/kids/papercut/anime/bg/stage${island}-sky.webp`
  const carry = newHeroesOn() && input.grown && mode === 'open' && !reduced
  const pageArt = newHeroesOn() && !input.grown ? extras[input.friend === 'tug' && mode === 'done' ? 'headstand-sleep' : habits[input.friend]?.picture] : null
  if (!art) throw new Error(`book: ${input.friend}`); const urls = [`${DIR}cover.webp`, `${DIR}open.webp`, `${DIR}page.webp`, LIGHT, sky, BODY_SHEET, art.sheet, ...(reduced ? [] : [fxUrl(mode === 'open' ? 'book-open' : 'friend-ring'), ...moveUrls([art])]), ...(artSheet(who) ? [artSheet(who)!] : [])], pages = PAGED.has(input.friend) && !input.grown && mode === 'open' ? `${DIR}pages-${input.friend}.webp` : null; if (pages) urls.push(pages); if (pageArt) urls.push(pageArt); await PIXI.Assets.load(urls); const tex = (u: string) => PIXI.Assets.get<Texture>(u)
  const world = new PIXI.Container(), view = new PIXI.Container(), back = new PIXI.Sprite(tex(sky)), dusk = new PIXI.Graphics().rect(-900, -600, 3300, 2100).fill(0x2c2146), halo = new PIXI.Sprite(tex(LIGHT)), book = new PIXI.Container(), stand = new PIXI.Container(); root.addChild(world); world.addChild(view); dusk.alpha = 0.5; back.anchor.set(0.5); back.position.set(W / 2, H / 2)
  halo.anchor.set(0.5); halo.blendMode = 'add'; halo.tint = 0xffd68c; halo.position.set(SPINE.x, SPINE.y); halo.width = halo.height = 1500; view.addChild(back, dusk, halo, book, stand)
  // 책: 오른쪽 반 · 왼쪽 반 · 쪽 둘 · 겉장
  const O = tex(urls[1]), half = (x: number) => { const s = new PIXI.Sprite(new PIXI.Texture({ source: O.source, frame: new PIXI.Rectangle(x, 0, HALF, TOP) })); s.position.set(x - HALF, -TOP / 2); return s }, rightHalf = half(HALF), leftBox = new PIXI.Container(), pic = new PIXI.Container(), inside = new PIXI.Sprite(tex(sky)), hole = new PIXI.Graphics(), edge = new PIXI.Graphics(); leftBox.addChild(half(0)); book.addChild(rightHalf, leftBox, pic); pic.addChild(inside, edge, hole)
  inside.anchor.set(0.5); inside.scale.set(1120 / inside.texture.width); inside.position.set(0, -46); pic.mask = hole; const frame = (g: Graphics) => g.moveTo(-556, -340).bezierCurveTo(-380, -372, -120, -362, 0, -318).bezierCurveTo(120, -362, 380, -372, 556, -340).lineTo(556, 262).bezierCurveTo(380, 236, 120, 246, 0, 280).bezierCurveTo(-120, 246, -380, 236, -556, 262).closePath()
  const fold = new PIXI.Graphics().rect(-26, -330, 26, 600).fill({ color: 0x5a2f3e, alpha: 0.13 }).rect(-8, -330, 8, 600).fill({ color: 0x5a2f3e, alpha: 0.18 }); pic.addChild(fold)
  const shot = (i: number) => { const S = tex(pages!).source, s = new PIXI.Sprite(new PIXI.Texture({ source: S, frame: new PIXI.Rectangle((i % 2) * 540, Math.floor(i / 2) * 360, 540, 360) })); s.anchor.set(0.5); s.scale.set(0.92); s.position.set(312, -40); return s }, shots: Sprite[][] = []
  const leaves = [0, 1].map(n => { const b = new PIXI.Container(), s = new PIXI.Sprite(tex(urls[2])); s.position.set(-4, -TOP / 2); b.addChild(s); if (pages) { const two = [shot(n * 2), shot(n * 2 + 1)]; two[1].scale.x = -0.92; shots.push(two); b.addChild(...two) } b.visible = false; book.addChild(b); return b })
  const cover = new PIXI.Container(), face = new PIXI.Sprite(tex(urls[0])), inner = new PIXI.Graphics().roundRect(10, 10, 640, 800, 30).fill(0x17606b).stroke({ width: 9, color: 0x3f2836 }), who0 = new PIXI.Container(); inner.y = face.y = -TOP / 2; cover.addChild(face, inner, who0); book.addChild(cover)
  const portrait = sheetBuddy(PIXI, art, tex(art.sheet), 290, true); portrait.view.position.set(359, 118); who0.addChild(portrait.view)
  // 둘
  const kit = makeBodyKit(PIXI, tex(BODY_SHEET)), HH = mode === 'open' ? 370 : 520, P = pipRig(PIXI, BODY_RIG, kit.sprite, HH, who), k0 = HH / BODY_RIG.height, FH = mode === 'open' ? 270 : 360, F = sheetBuddy(PIXI, art, tex(art.sheet), FH, reduced), shade = (r: number) => { const g = new PIXI.Graphics().ellipse(0, 0, r, r * 0.15).fill({ color: 0x4a2c3a, alpha: 0.28 }); stand.addChild(g); return g }, hs = shade(HH * 0.22), fs = shade(FH * 0.32), hero = new PIXI.Container(), pal = new PIXI.Container(); hero.addChild(P.view); pal.addChild(F.view); stand.addChild(hero, pal)
  const dust = Array.from({ length: reduced ? 0 : 16 }, (_, i) => { const s = new PIXI.Sprite(tex(LIGHT)); s.anchor.set(0.5); s.blendMode = 'add'; s.tint = i % 3 ? 0xffe7a3 : 0xbff3e8; view.addChild(s); return { s, a: (i / 16) * Math.PI * 2 + (i % 2) * 0.3, r: 260 + ((i * 97) % 300), z: 18 + ((i * 53) % 26) } })
  const vignette = pageArt ? new PIXI.Sprite(tex(pageArt)) : null
  if (vignette) {
    vignette.anchor.set(.5, 590 / 640)
    vignette.scale.set(FH / 376)
    pal.addChild(vignette)
  }
  let s = reduced ? BOOK_S[mode] : 0, t = 0, rung = 0, over = false
  const bells: readonly (readonly [number, 'swish' | 'lift' | 'chime' | 'tap' | 'finish'])[] = mode === 'open' ? [[0.1, 'swish'], [0.72, 'tap'], [1.0, 'lift'], [2.1, 'chime'], [3.2, 'finish']] : [[0.85, 'lift'], [1.75, 'tap'], [1.95, 'swish'], [2.3, 'finish']]
  const layBook = (coverU: number, leafU: readonly number[], spread: number) => {
    const v = leafAt(coverU); cover.visible = coverU < 0.5; cover.scale.set(v.sx, v.sy); cover.skew.y = v.skew; inner.visible = false; leftBox.visible = coverU >= 0.5; leftBox.scale.set(coverU >= 1 ? 1 : -v.sx, v.sy); leftBox.skew.y = coverU >= 1 ? 0 : -v.skew
    leaves.forEach((b, i) => { const u = leafU[i]; b.visible = u > 0 && (u < 1 || (!!pages && spread < 1)); /* 넘어간 쪽의 그림은 만난 자리가 다 번질 때까지 남는다 */ if (shots[i]) { shots[i][0].visible = u < 0.5; shots[i][1].visible = u >= 0.5 } const l = leafAt(u); b.scale.set(l.sx, l.sy); b.skew.y = l.skew })
    pic.visible = spread > 0; hole.clear(); if (spread >= 1) frame(hole).fill(0xffffff); else if (spread > 0) { const n = 40; for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI * 2, r = 700 * spread * (1 + 0.07 * Math.sin(a * 5 + spread * 6) + 0.04 * Math.sin(a * 9)), x = clamp((Math.cos(a) * r + 556) / 1112) * 1112 - 556, y = clamp((Math.sin(a) * r + 340 + 40) / 590) * 590 - 330; if (i) hole.lineTo(x, y); else hole.moveTo(x, y) } hole.closePath().fill(0xffffff) }
  }
  const standUp = (u: number): { sx: number; sy: number } => { if (u >= 1) return { sx: 1, sy: 1 }; const a = Math.max(0.15, arrive(u)); return { sx: a * (1 + 0.1 * (1 - a)), sy: a } /* 납작한 그림이 늘어나지 않고 작은 몸이 그대로 커진다 */ }
  const glow = effect(PIXI, mode === 'open' ? 'book-open' : 'friend-ring', mode === 'open' ? 520 : 475)
  // 책 그림이 두 겹이 되지 않게 위로 퍼지는 빛만 실제 책장 뒤에서 보인다.
  if (mode === 'open') view.addChildAt(glow.view, view.getChildIndex(book))
  else view.addChild(glow.view)
  const draw = (dt: number) => {
    let q: { x: number; y: number; sx?: number; sy?: number }; P.reset(); P.act(null); let hx: number, hy: number, fx: number, fy: number, hu = { sx: 1, sy: 1 }, fu = { sx: 1, sy: 1 }
    if (mode === 'open') {
      const B = openBeats(s), drop = 1 - arrive(B.fall), hit = B.fall >= 1 && s < 1.05 ? keepVolume(1 - 0.05 * Math.sin(((s - 0.75) / 0.3) * Math.PI)) : { sx: 1, sy: 1 }; book.position.set(SPINE.x - (HALF / 2) * Z * (1 - B.cover), SPINE.y - 720 * drop + (B.fall >= 1 ? 4 * Math.sin(t * 1.4) * (1 - B.cover) : 0)); book.rotation = -0.22 * drop; book.scale.set(Z * hit.sx, Z * hit.sy); layBook(B.cover, B.leaf, B.spread)
      halo.alpha = 0.25 + 0.45 * B.cover; if (B.hi > 0 && B.hi < 1 && !reduced) { q = hello(P, B.hi, t); F.act('hello', B.hi) } else { q = rest(P, t, reduced); P.face('happy'); F.act('rest', 0) } hx = 540; hy = 694; fx = 960; fy = 694; hu = standUp(B.rise[0]); fu = standUp(B.rise[1]); hero.visible = B.rise[0] > 0; pal.visible = B.rise[1] > 0; F.toward(-1)
      const z = 1 + 0.13 * B.near; view.scale.set(z); view.position.set((W / 2) * (1 - z), 520 * (1 - z)); for (const d of dust) { const u = c(s, 2.0 + (d.r % 7) * 0.05, 3.6); d.s.visible = u > 0 && u < 1; d.s.position.set(SPINE.x + Math.cos(d.a) * d.r * 1.25 * ease(u), SPINE.y + Math.sin(d.a) * d.r * 0.8 * ease(u) - 60 * u); d.s.width = d.s.height = d.z * 2 * Math.sin(Math.PI * u) }
    } else {
      const B = doneBeats(s), L = leap(B.out, 0.16, 0.86), go = ease(c(B.out, 0.16, 0.86)); book.rotation = 0; const sm = 1 - 0.3 * B.shut; book.position.set(SPINE.x - (HALF / 2) * Z * sm * B.shut, SPINE.y - 20 - 60 * B.shut + 6 * Math.sin(t * 1.3) * B.shut); book.scale.set(Z * sm); layBook(1 - B.shut, [0, 0], B.shut > 0 ? 0 : 1); pic.alpha = 1 - c(s, 1.55, 1.85); halo.alpha = 0.4 + 0.3 * Math.sin(Math.PI * clamp(B.glad)); view.scale.set(1); view.position.set(0, 0)
      hx = 380; hy = 846; fx = 905 + (1090 - 905) * go; fy = 690 + (846 - 690) * go - 210 * L.air; const grow = 0.78 + 0.22 * go; fu = { sx: grow * L.sx, sy: grow * L.sy }; F.toward(-1); hero.visible = pal.visible = true
      if (B.glad > 0 && B.glad < 1 && !reduced) { q = react(P, 'right', B.glad, t); F.act('joy', B.glad) } else if (B.hi > 0 && B.hi < 1 && !reduced) { q = hello(P, B.hi, t); F.act('hello', B.hi) } else { q = rest(P, t, reduced); if (s < 2.2) { P.turn(0.7); if (B.out > 0.1 && B.out < 1) P.act('surprise'); P.face(B.out > 0.1 && B.out < 1 ? 'oh' : 'happy') } else P.face('happy'); if (B.wow > 0 && B.wow < 1) F.act('wow', B.wow); else F.act('rest', 0) }
      for (const d of dust) { const u = c(s, 1.7 + (d.r % 7) * 0.04, 3.1); d.s.visible = u > 0 && u < 1; d.s.position.set(1090 + Math.cos(d.a) * d.r * 0.8 * ease(u), 700 + Math.sin(d.a) * d.r * 0.7 * ease(u) - 80 * u); d.s.width = d.s.height = d.z * 2 * Math.sin(Math.PI * u) }
    }
    if (!reduced) {
      if (mode === 'open') {
        glow.view.position.set(SPINE.x, SPINE.y - 145)
        glow.show(s - 1.48)
        if (s > 2.72 && s < 3.12) P.act('page-turn')
      } else {
        glow.view.position.set(fx, fy - FH * .42)
        glow.show(s - 1.58)
        const u = doneBeats(s).out
        F.motion(u > 0 && u < .16 ? 'prepare' : u >= .16 && u < .86 ? 'air' : u >= .86 && u < 1 ? 'land' : null)
      }
    }
    if (vignette) {
      vignette.visible = reduced || (mode === 'open' ? s >= 3.25 : s < .85)
      F.view.visible = !vignette.visible
    }
    if (carry && s < .96) {
      const walk = ease(c(s, 0, .62)), give = ease(c(s, .52, .96))
      fx = 140 + 442 * walk
      fy = 697
      fu = { sx: 1.12, sy: 1.12 }
      pal.visible = true
      pal.alpha = 1 - give
      F.toward(1)
      const z = .23 + (Z - .23) * give
      book.scale.set(z)
      book.rotation = -.06 * (1 - give)
      book.position.set((fx + 148) * (1 - give) + SPINE.x * give - HALF * z / 2, 574 - 104 * give)
      portrait.view.alpha = give
    } else if (carry) {
      pal.alpha = 1
      portrait.view.alpha = 1
    }
    P.view.position.set(q.x * k0, q.y * k0); P.view.scale.set(k0 * (q.sx ?? 1), k0 * (q.sy ?? 1)); hero.position.set(hx, hy); hero.scale.set(hu.sx, hu.sy); pal.position.set(fx, fy); pal.scale.set(fu.sx, fu.sy); hs.position.set(hx, hy); hs.visible = hero.visible; hs.alpha = Math.min(1, hu.sy); fs.position.set(fx, mode === 'done' ? 690 + 156 * ease(c(doneBeats(s).out, 0.16, 0.86)) : fy); fs.visible = pal.visible; fs.alpha = Math.min(1, fu.sy); F.look(-6, 0); F.tick(dt)
  }
  const fit = (w: number, h: number) => { const z = Math.min(w / W, h / H); world.scale.set(z); world.position.set((w - W * z) / 2, (h - H * z) / 2); back.scale.set(Math.max(w / z / back.texture.width, h / z / back.texture.height) * 1.16) }; const z0 = size(); fit(z0.w, z0.h); draw(0)
  return {
    urls, resize: fit, ambient: ['breath'], probe: () => ({ ambientScale: ambientScale(false, reduced), particles: dust.length }), skip() { s = Math.max(s, BOOK_S[mode] - 0.001) }, shed(f) { if (f === 'particles') for (const d of dust.splice(0)) d.s.destroy() },
    tick(dt) { if (reduced && t === 0) input.onSound?.(mode === 'open' ? 'swish' : 'finish'); t += dt; s = Math.min(BOOK_S[mode], s + dt); while (rung < bells.length && s >= bells[rung][0]) { if (!reduced) input.onSound?.(bells[rung][1]); rung++ } if (!reduced) draw(dt); if (!over && s >= BOOK_S[mode] && t > (reduced ? 1.6 : 0)) { over = true; input.onEnd?.() } },
  }
}
