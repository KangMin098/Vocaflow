// apps/web/src/components/kids/papercut/motion/place/walk-scene.ts
// 자리 찾기의 무대 — 섬 여섯이 다리 하나로 이어져 있다. 「나」의 안내 친구가 섬 앞에 서서 함께 듣고, 건너가거나 거기서 멈춘다. 멈춘 섬이 시작 섬이다.
//   ask     화면 위쪽으로 물러나 아래를 물음에게 내준다(물음 화면은 앱의 것)
//   answer  무엇을 답했든 똑같은 끄덕임. 맞고 틀림을 이 장면은 받지도 알리지도 않는다
//   cross   다음 섬으로 걸어 건넌다
//   settle  여기서 산다: 그 섬의 무리가 나와 맞이한다. 어느 섬에서 멈추든 같은 크기의 반가움이다
// 몇 번째인지, 몇 개 남았는지, 얼마나 왔는지 세지 않는다. 뒤 섬이 더 좋은 상으로 보이지 않게 지나온 섬도 앞 섬도 같은 크기로 서 있다.
import type { Container, Sprite, Texture } from 'pixi.js'
import { BODY_RIG, makeBodyKit } from '../body/parts'
import { fitStage } from '../castle/gate-scene'
import { EASE, Tweens } from '../castle/tweens'
import { ambientScale } from '../core'
import { artSheet, BODY_SHEET, castOf, type Who } from '../grow/cast'
import { groupAt } from '../grow/growth'
import { clamp, hello, hump, rest, step } from '../grow/stances'
import type { SceneContext, SceneHandle } from '../PixiStage'
import { pipRig, type PipRig } from '../rig/pip-rig'
import { animeNow } from '../world/anime'
import { seaUrl } from '../world/ground'

const P = '/kids/papercut', W = `${P}/world`, SEAS = [`${W}/sea-bg.webp`, `${W}/sea2-bg.webp`, `${W}/sea3-bg.webp`] as const, PIER = `${W}/harbor-pier.webp`, WHEEL = `${W}/prop-pinwheel.webp`, WAVES = [`${W}/wave2-1.webp`, `${W}/wave2-2.webp`] as const, CLOUDS = [`${P}/map-cloud-a.webp`, `${P}/map-cloud-c.webp`] as const
export const ISLANDS = 6
export const islandArt = (n: number) => `${P}/map-island-${n}.webp`
/** 섬과 섬 사이, 다리 바닥의 높이, 아이 키 */
export const GAP = 920, DECK = 672, TALL = 236
/** 한 번 건너는 시간(초)과 맞이하는 시간. 다 합쳐도 몇 초이고, 누르면 곧바로 끝난다 */
export const CROSS_S = 1.5, WELCOME_S = 2.5
/** 그 섬에서 맞이하는 무리(섬 1~3 첫째 · 4~5 둘째 · 6 셋째). 안내하는 아이는 이미 와 있으니 뺀다 */
export const greeters = (island: number, guide: Who): Who[] => castOf(groupAt(island - 1)).filter(w => w !== guide)
/** 맞이하는 아이들이 서는 자리(섬 가운데에서). 안내 친구는 -210 에 선다 */
export const greetSpots = (n: number): number[] => Array.from({ length: n }, (_, i) => -20 + i * (n > 3 ? 138 : 156))
/** 섬의 때: 1~3 낮 · 4~5 늦은 바다 · 6 저녁 바다. 0~2 사이를 걸으며 스민다 */
export const seaOf = (at: number): number => clamp((at - 3) / 0.9) + clamp((at - 5) / 0.9)

type Sound = (n: string) => void
export type WalkHandle = SceneHandle & { ask: (on: boolean) => Promise<void>; answer: (sound: Sound) => void; cross: (sound: Sound) => Promise<number>; settle: (sound: Sound) => Promise<number>; skip: () => void; island: () => number }

export async function buildWalkScene(ctx: SceneContext, input: { start: number; guide: Who }): Promise<WalkHandle> {
  const { PIXI, root, size, reduced } = ctx, tw = new Tweens(reduced), guide = input.guide, sheets = (l: readonly Who[]) => l.flatMap(w => artSheet(w) ?? [])
  const first = Math.min(ISLANDS, Math.max(1, Math.round(input.start))), drawn = animeNow(), at_ = (l: readonly string[]) => l.map(seaUrl), seasU = at_(SEAS), wavesU = at_(WAVES), cloudsU = at_(CLOUDS), pierU = seaUrl(PIER), wheelU = seaUrl(WHEEL), isleU = (n: number) => seaUrl(islandArt(n)), urls = [...new Set(seasU), pierU, wheelU, ...wavesU, ...cloudsU, BODY_SHEET, ...sheets([guide])]
  await PIXI.Assets.load([...urls, ...[first, first + 1].filter(n => n <= ISLANDS).map(isleU)]); let gone = false
  const tex = (u: string) => PIXI.Assets.get<Texture>(u), kit = makeBodyKit(PIXI, tex(BODY_SHEET))
  const seas = seasU.map((u, i) => { const s = new PIXI.Sprite(tex(u)); s.anchor.set(0.5, 400 / 900); s.alpha = i ? 0 : 1; root.addChild(s); return s }), world = new PIXI.Container(), far = new PIXI.Container(), isles = new PIXI.Container(), mid = new PIXI.Container(), deck = new PIXI.Container(), folk = new PIXI.Container(), front = new PIXI.Container(); folk.sortableChildren = true
  root.addChild(world); world.addChild(far, isles, mid, deck, folk, front)
  const X = (n: number) => 640 + (n - 1) * GAP, span = GAP * (ISLANDS - 1) + 4200
  for (let i = 0; i < 12; i++) { const s = new PIXI.Sprite(tex(cloudsU[i % 2])); s.anchor.set(0.5); s.scale.set((150 + (i % 3) * 46) / s.texture.width); s.position.set(-200 + i * 470, 128 + (i * 97) % 170); s.alpha = 0.92; far.addChild(s) }
  // 섬은 다가갈 때 그림이 와 있으면 된다. 늦게 오면 그때 솟는다
  const land: (Sprite | null)[] = Array.from({ length: ISLANDS + 1 }, () => null)
  const place = (n: number) => { if (gone || land[n]) return; const t = tex(isleU(n)); if (!t) return; const shade = new PIXI.Graphics().ellipse(X(n), 640, 270, 26).fill({ color: 0x0c4f52, alpha: 0.3 }), s = new PIXI.Sprite(t); s.anchor.set(0.5, 0.965); s.scale.set(560 / t.width); s.position.set(X(n), 648); isles.addChild(shade, s); land[n] = s }
  place(first); place(first + 1)
  const wave = wavesU.map((u, i) => { const t = new PIXI.TilingSprite({ texture: tex(u), width: span, height: 146 }); t.tilePosition.y = -1; t.position.set(-1900, [628, 768][i]); (i ? front : mid).addChild(t); return t }); mid.addChild(new PIXI.Graphics().rect(-1900, 772, span, 200).fill(drawn ? 0x2292bc : 0x1c8a8c)); const deep = [0xd3e6ea, 0xb7d3da, 0x9fc2cc, 0x8bb3c0, 0x7aa5b4, 0x6d99aa, 0x628ea0, 0x5a8698, 0x547f91, 0x4f798b, 0x4b7486, 0x487082, 0x466d7f, 0x446b7d].map((c, i) => { const t = new PIXI.TilingSprite({ texture: tex(wavesU[i % 2]), width: span, height: 146 }); t.tilePosition.set(i * 170, -1); t.position.set(-1900, 878 + i * 104); front.addChild(t); return { t, c } }); front.addChild(new PIXI.Graphics().rect(-1900, 2372, span, 1800).fill(0x0b4b52)) // 물음 뒤에 깔리는 깊은 물: 겹겹이 어두워진다
  const boards = new PIXI.TilingSprite({ texture: tex(pierU), width: span, height: 260 }); boards.tileScale.set(0.72); boards.height = 187; boards.position.set(-1900, DECK - 34); deck.addChild(boards)
  // 다리 난간의 바람개비: 답할 때마다 똑같이 휙 돈다. 수를 세는 것이 아니라 늘 같은 다섯이다
  const wheels = Array.from({ length: (ISLANDS + 1) * 2 }, (_, i) => { const c = new PIXI.Container(), x = X(1) - GAP * 0.72 + (i * GAP) / 2, pole = new PIXI.Graphics().roundRect(-4, -122, 8, 124, 4).fill(0xf6efe0).roundRect(-4, -122, 3, 124, 2).fill({ color: 0xc9b999, alpha: 0.6 }), w = new PIXI.Sprite(tex(wheelU)); w.anchor.set(0.5); w.scale.set(74 / w.texture.width); w.y = -122; c.addChild(pole, w); c.position.set(x, DECK - 22); deck.addChild(c); return w }); let spin = 0, turn = 0

  type Actor = { who: Who; R: PipRig; box: Container; x: number; walk: number; hi: number; t0: number }
  const make = (who: Who, x: number, i: number, h = TALL): Actor => { const R = pipRig(PIXI, BODY_RIG, kit.sprite, h, who, false), box = new PIXI.Container(); box.label = 'mover'; box.addChild(new PIXI.Graphics().ellipse(0, 0, h * 0.24, h * 0.034).fill({ color: 0x3a2410, alpha: 0.3 }), R.view); box.position.set(x, DECK + 10); folk.addChild(box); return { who, R, box, x, walk: 0, hi: -1, t0: i * 0.9 } }
  const me = make(guide, X(first) - 60, 0), crowd: Actor[] = []
  let clock = 0, at = first, nod = 0, lift = 0, push = 0, cam = me.x, W0 = 1, H0 = 1, settled = false, busy: Promise<unknown> = Promise.resolve()
  const pose = (a: Actor) => {
    const k = TALL / BODY_RIG.height, o = a.walk > 0 && a.walk < 1 ? { ...step(a.R, ((clock + a.t0) * 13) % 8), sx: 1, sy: 1 } : a.hi >= 0 && a.hi < 1 ? hello(a.R, a.hi, clock + a.t0) : { ...rest(a.R, clock + a.t0, reduced), sx: 1, sy: 1 }
    if (a === me && a.walk <= 0 && a.hi < 0) { // 끄덕임: 고개가 한 번 내려갔다 오고 꼬리와 귀가 따라온다. 어떤 답이든 같다
      if (lift > 0.5) { a.R.turn(0.25); a.R.eyes(true, 0, 9) } const n = hump(nod); a.R.joint('head').rotation += 0.05 * n; a.R.joint('head').y += 26 * n; o.y -= 20 * hump(clamp(nod * 1.6 - 0.6)); if (nod > 0) a.R.face('happy')
    }
    a.R.view.position.set(o.x * k, o.y * k); a.R.view.scale.set(k * o.sx, k * o.sy); a.box.x = a.x; a.box.zIndex = a === me ? 5 : 4
  }
  /** 물을 때는 위로 물러나 아래 절반을 비운다. 세로 화면에서도 아이가 가운데 */
  const shoot = () => {
    const f = fitStage(W0, H0), tall = clamp((1.05 - W0 / H0) / 0.35), z = f.scale * (1 + 0.38 * tall) * (1 - 0.36 * lift) * (1 + 0.1 * push), ground = H0 * (0.79 - 0.38 * lift) + 0.03 * H0 * push; world.scale.set(z); const sway = reduced ? 0 : 5 * Math.sin(clock * 0.45)
    world.position.set(W0 / 2 - (cam + sway) * z, ground - DECK * z); far.x = (cam - X(1)) * 0.55
    const hy = world.y + 430 * z, s = Math.max(W0 / 1380, hy / 392, (H0 - hy) / 492); for (const b of seas) { b.scale.set(s); b.position.set(W0 / 2, hy) }
    const sea = seaOf((cam - X(1)) / GAP + 1); seas[1].alpha = clamp(sea); seas[2].alpha = clamp(sea - 1); const hue = [0xffffff, 0xe6eef5, 0xb9c4e6]; for (const w of wave) w.tint = hue[Math.round(sea)]; for (const d of deep) d.t.tint = d.c
    // 화면 밖의 물결과 다 덮인 바다는 그리지 않는다(걷는 동안 이 물결 열넷이 가장 느렸다)
    deep.forEach((d, i) => { d.t.visible = world.y + (870 + i * 104) * z < H0 }); seas[0].visible = seas[1].alpha < 1 && seas[2].alpha < 1; seas[1].visible = seas[1].alpha > 0 && seas[2].alpha < 1; seas[2].visible = seas[2].alpha > 0
  }
  const draw = (dt: number) => {
    spin *= Math.exp(-dt * 1.5); turn += dt * (reduced ? 0 : 0.5 + spin); wheels.forEach((w, i) => { w.rotation = turn * (i % 2 ? 1 : -1) + i })
    wave.forEach((w, i) => { w.tilePosition.x = reduced ? 0 : clock * (i ? 16 : -10); w.y = [628, 768][i] + (reduced ? 0 : 4 * Math.sin(clock * 1.1 + i * 1.9)) })
    for (const [i, d] of deep.entries()) d.t.tilePosition.x = i * 170 + (reduced ? 0 : clock * (i % 2 ? -7 : 9))
    pose(me); crowd.forEach(pose); shoot()
  }
  const go = (a: Actor, x: number, s: number, late = 0) => { const x0 = a.x; if (reduced) { a.x = x; return Promise.resolve() } a.walk = 0.001; return tw.run(s, k => { a.walk = k >= 1 ? 0 : Math.max(0.001, k); a.x = x0 + (x - x0) * k }, EASE.linear, late) }
  const greet = (a: Actor, s = 1) => { if (reduced) return Promise.resolve(); a.hi = 0; return tw.run(s, k => { a.hi = k >= 1 ? -1 : k }, EASE.linear) }
  /** 앞의 움직임이 끝난 뒤에 다음을 한다. 빨리 눌러도 겹치지 않는다 */
  const queue = <T,>(f: () => Promise<T>): Promise<T> => { const p = busy.then(f, f); busy = p.catch(() => undefined); return p }
  const ahead = (n: number, more: string[] = []) => { const list = [...(n <= ISLANDS && !land[n] ? [isleU(n)] : []), ...more]; if (list.length) void PIXI.Assets.load(list).then(() => place(n), () => undefined) }
  { const s = size(); W0 = s.w; H0 = s.h; draw(0) }
  return {
    urls: [...urls, ...Array.from({ length: ISLANDS }, (_, i) => isleU(i + 1))], ambient: reduced ? [] : ['breath', 'wave', 'pinwheel'], probe: () => ({ ambientScale: ambientScale(false, reduced), particles: 0 }), resize(w, h) { W0 = w; H0 = h; draw(0) }, destroy() { gone = true; tw.clear() },
    tick(dt) { clock += dt; tw.advance(dt); draw(dt) }, island: () => at, skip() { tw.finish() },
    ask(on) { ahead(at + 1, sheets(greeters(at, guide))); const a = lift; return queue(() => tw.run(0.5, k => { lift = a + ((on ? 1 : 0) - a) * k }, EASE.inOut)) },
    answer(sound) { if (settled) return; sound('tap'); spin = reduced ? 0 : 9; void tw.run(0.55, k => { nod = k >= 1 ? 0 : k }, EASE.linear) },
    cross: sound => queue(async () => {
      if (at >= ISLANDS || settled) return at
      const n = at + 1; await PIXI.Assets.load(isleU(n)).catch(() => undefined); if (gone) return at; place(n); sound('swish'); const c0 = cam, l0 = lift
      void tw.run(CROSS_S + 0.1, k => { cam = c0 + (X(n) - 60 - c0) * k; lift = l0 * (1 - hump(k) * 0.55) }, EASE.inOut); await go(me, X(n) - 60, CROSS_S); lift = l0; at = n; ahead(n + 1); return at
    }),
    settle: sound => queue(async () => {
      if (settled) return at
      settled = true; const who = greeters(at, guide), l0 = lift, c0 = cam, spots = greetSpots(who.length); await PIXI.Assets.load(sheets(who)).catch(() => undefined); if (gone) return at
      who.forEach((w, i) => { const a = make(w, X(at) + 760 + i * 120, i + 1); if (reduced) a.x = X(at) + spots[i]; crowd.push(a) }); sound('swish'); void tw.run(0.6, k => { lift = l0 * (1 - k); cam = c0 + (X(at) + 86 - c0) * k }, EASE.inOut); void go(me, X(at) - 210, 0.4)
      await Promise.all(crowd.map((a, i) => go(a, X(at) + spots[i], 0.8, 0.1 * i).then(() => { sound('tap'); return greet(a, 0.9) }))); sound('finish'); void tw.run(0.9, k => { push = k }, EASE.out); void greet(me, 0.9); spin = reduced ? 0 : 8; await Promise.all(crowd.map(a => greet(a, 0.8))); return at
    }),
  }
}
