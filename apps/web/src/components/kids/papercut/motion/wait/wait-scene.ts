// apps/web/src/components/kids/papercut/motion/wait/wait-scene.ts
// 비는 화면의 무대. 기다림 · 끊김 · 없음을 글이 아니라 지금 「나」의 몸이 보인다.
//   late    그림이 아직 안 왔다: 빈 종이 뒤에서 이쪽저쪽으로 고개를 내밀어 본다
//   quiet   소리가 안 난다: 소라를 귀에 대고, 들여다보고, 톡톡 흔들어 다시 대 본다
//   away    망이 끊겼다: 다리의 널이 빠져 있다. 끝에 걸터앉아 발을 흔든다. trying 이면 널을 놓아 본다(안 되면 널이 도로 떠 가고 다시 앉는다)
//   nobook  책이 아직 없다: 빈 책받침을 닦아 두고, 나비가 그 자리에 앉는다
//   done    오늘 것을 다 했다: 덮은 책 곁에 앉아 한 번 손을 흔들고 꾸벅꾸벅 존다. 더 하자고 하지 않는다
// 얼마나 기다렸는지, 얼마나 남았는지 보이지 않는다. 어느 것도 실망하거나 꾸짖는 얼굴을 하지 않고, 서두르는 몸짓도 없다.
import type { Container, Sprite, Texture } from 'pixi.js'
import { BODY_RIG, makeBodyKit } from '../body/parts'
import { fitStage } from '../castle/gate-scene'
import { EASE, Tweens } from '../castle/tweens'
import { ambientScale } from '../core'
import { BODY_SHEET, castSheet, groupOf, type Who } from '../grow/cast'
import { clamp, ease, hump, moveArm, moveReach, rest, sitting, stance } from '../grow/stances'
import type { SceneContext, SceneHandle } from '../PixiStage'
import { pipRig } from '../rig/pip-rig'
import { buildHomeScene } from '../world/home-scene'

export const WAITS = ['late', 'quiet', 'away', 'nobook', 'done'] as const
export type Wait = (typeof WAITS)[number]
const P = '/kids/papercut', W = `${P}/world`
/** 상태마다 드는 그림(바탕과 주인공은 빼고) */
export const WAIT_ART: Readonly<Record<Wait, readonly string[]>> = {
  late: [`${P}/prop-bookblank.webp`], quiet: [`${P}/prop-conch.webp`], away: [`${W}/sea2-bg.webp`, `${W}/harbor-pier.webp`, `${P}/map-boat.webp`, `${W}/wave2-1.webp`, `${W}/wave2-2.webp`],
  nobook: [`${P}/home-bookstand.webp`, `${P}/prop-butterfly.webp`], done: [`${P}/prop-openbook.webp`, `${W}/prop-lamp.webp`],
}
/** 한 바퀴의 길이(초). 느리다: 재촉으로 읽히지 않게 */
export const LOOP_S: Readonly<Record<Wait, number>> = { late: 8, quiet: 7.2, away: 9, nobook: 10, done: 6 }
/** late 의 고개가 어느 쪽으로 얼마나 나와 있나(-1 왼쪽 ~ 1 오른쪽) */
export const peekAt = (t: number): number => { const k = (t % LOOP_S.late) / LOOP_S.late, on = (a: number, b: number) => ease((k - a) / 0.09) * (1 - ease((k - b) / 0.09)); return on(0.04, 0.4) - on(0.54, 0.9) }
/** quiet 의 소라: ear 귀에 댄 만큼, look 들여다보는 만큼, shake 흔드는 만큼 */
export const conchAt = (t: number): { ear: number; look: number; shake: number } => { const k = (t % LOOP_S.quiet) / LOOP_S.quiet, down = ease((k - 0.44) / 0.09) * (1 - ease((k - 0.88) / 0.1)); return { ear: 1 - down, look: down * (1 - ease((k - 0.62) / 0.05)), shake: hump((k - 0.64) / 0.22) } }

export type WaitHandle = SceneHandle & { trying: (on: boolean) => void }
export async function buildWaitScene(ctx: SceneContext, input: { state: Wait; who: Who; /** 바탕 없이 주인공과 물건만(활동 위에 얹는 작은 자리) */ bare?: boolean }): Promise<WaitHandle> {
  const { PIXI, root, size, reduced } = ctx, { state, who, bare = false } = input, tier = groupOf(who), tw = new Tweens(reduced), sea = state === 'away', dusk = state === 'done'
  const urls = [...WAIT_ART[state], BODY_SHEET, ...(who === 'pip' ? [] : [castSheet(who)])], hill = new PIXI.Container()
  // 바탕을 못 세워도 주인공은 선다(부모의 종이 바탕이 뒤에 있다)
  const [, place] = await Promise.all([PIXI.Assets.load(urls), bare || sea ? null : buildHomeScene({ ...ctx, root: hill }, { tier, marks: 0, time: dusk ? 'evening' : 'day', clear: true }).catch(() => null)])
  const tex = (u: string) => PIXI.Assets.get<Texture>(u), sp = (u: string, h: number, ax = 0.5, ay = 1) => { const s = new PIXI.Sprite(tex(u)); s.anchor.set(ax, ay); s.scale.set(h / s.texture.height); return s }
  const art = WAIT_ART[state], kit = makeBodyKit(PIXI, tex(BODY_SHEET)), TALL = state === 'late' ? 330 : 316, R = pipRig(PIXI, BODY_RIG, kit.sprite, TALL, who, true), k = TALL / BODY_RIG.height
  const veil = new PIXI.Graphics().rect(0, 0, 10, 10).fill(dusk ? 0x8f86c9 : 0xf6fbff); veil.alpha = dusk ? (tier === 1 ? 0.85 : tier === 2 ? 0.45 : 0) : 0.3; if (dusk) veil.blendMode = 'multiply'; hill.addChild(veil)
  const world = new PIXI.Container(), back = new PIXI.Container(), folk = new PIXI.Container(), front = new PIXI.Container(); world.addChild(back, folk, front)
  const box = new PIXI.Container(), shade = new PIXI.Graphics().ellipse(0, 0, TALL * 0.24, TALL * 0.034).fill({ color: dusk ? 0x1c1840 : 0x2c4a1c, alpha: 0.28 }); box.addChild(shade, R.view); folk.addChild(box)
  const ground = (x: number, y: number, w: number) => back.addChild(new PIXI.Graphics().ellipse(x, y, w, w * 0.13).fill({ color: dusk ? 0x1c1840 : 0x2c4a1c, alpha: 0.26 }))
  // 저마다의 물건
  const waves: { t: import('pixi.js').TilingSprite; y: number }[] = [], planks: Container[] = []
  let bg: Sprite | null = null, boat: Sprite | null = null, fly: Sprite | null = null, glow: Container | null = null, conch: Sprite | null = null
  const DECK = 610, EDGE = 520, FAR = 880, G = 690
  if (sea) {
    bg = sp(art[0], 900, 0.5, 400 / 900); root.addChild(bg)
    const wave = (u: string, y: number, to: Container) => { const t = new PIXI.TilingSprite({ texture: tex(u), width: 5200, height: 146 }); t.position.set(-1960, y); to.addChild(t); waves.push({ t, y }) }
    const pier = (x: number, w: number, from: number) => { const t = new PIXI.TilingSprite({ texture: tex(art[1]), width: w, height: 187 }); t.tileScale.set(0.72); t.tilePosition.x = from; t.position.set(x, DECK - 34); back.addChild(t) }
    wave(art[3], 566, back); pier(EDGE - 2600, 2600, 0); pier(FAR, 2600, 60)
    for (let i = 0; i < 4; i++) { const c = new PIXI.Container(), w = (FAR - EDGE) / 4, t = new PIXI.Sprite(new PIXI.Texture({ source: tex(art[1]).source, frame: new PIXI.Rectangle(30 + i * 125, 0, 125, 146) })); t.scale.set((w + 1) / 125, 0.72); c.addChild(t); c.position.set(EDGE + i * w, DECK - 34); front.addChild(c); planks.push(c) }
    boat = sp(art[2], 132, 0.5, 0.9); front.addChild(boat); wave(art[4], 716, front); front.addChild(new PIXI.Graphics().rect(-1960, 846, 5200, 1200).fill(0x1c8a8c))
  } else if (state === 'late') { ground(640, G + 22, 220); const b = sp(art[0], 372); b.position.set(640, G + 34); front.addChild(b) }
  else if (state === 'nobook') { ground(790, G + 10, 170); const b = sp(art[0], 372); b.position.set(790, G + 26); back.addChild(b); fly = sp(art[1], 62, 0.5, 0.5); front.addChild(fly) }
  else if (state === 'done') {
    const lamp = sp(art[1], 420); lamp.position.set(866, G - 16); back.addChild(lamp); glow = new PIXI.Container(); for (const [r, a] of [[210, 0.1], [130, 0.14], [66, 0.24]] as const) glow.addChild(new PIXI.Graphics().circle(0, 0, r).fill({ color: 0xffdf90, alpha: a })); glow.position.set(866, G - 336); front.addChild(glow)
    ground(424, G + 14, 120); const b = sp(art[0], 176, 0.5, 0.86); b.position.set(424, G + 14); b.rotation = -0.05; back.addChild(b)
  } else { conch = sp(art[0], 88, 0.5, 0.5); front.addChild(conch) }
  if (place) root.addChild(hill); root.addChild(world)

  let t = 0, lay = 0, up = 0, want = false
  const at = { late: 640, quiet: 640, away: EDGE - 58, nobook: 540, done: 632 }[state], floor = sea ? DECK + 8 : state === 'late' ? G + 8 : G
  const seat = (o: { y: number }) => { R.view.position.set(0, o.y * k) }
  const draw = () => {
    const q = t % LOOP_S[state], J = R.joint; let x = at; const y = floor; shade.visible = true; R.view.scale.set(k)
    if (state === 'late') {
      const d = reduced ? 0.8 : peekAt(t), on = Math.abs(d), o = stance(R, 'idle'); x += d * 232; J('body').rotation += 0.13 * d; J('head').rotation += 0.16 * d; R.turn(-0.5 * d); R.eyes((t + 0.7) % 3.9 < 3.75, -7 * d, 4); R.face(on > 0.8 && q % 4 > 2 ? 'oh' : 'smile')
      seat({ y: o.y - (reduced ? 0 : 6 * Math.sin(t * 2.1)) }); shade.visible = on > 0.5
    } else if (state === 'quiet') {
      const c = reduced ? { ear: 1, look: 0, shake: 0 } : conchAt(t), o = rest(R, t, true), b = Math.sin(t * 2.1), sh = c.shake * Math.sin(t * 21), lean = want ? 0.1 : 0
      R.front('arm-upper-r', true); R.front('arm-upper-l', c.ear < 0.6); const ear = R.stage() === 3 ? [1372, 826] : [1352, 852], low = [1000, 1196 + 26 * sh], hx = low[0] + (ear[0] - low[0]) * c.ear, hy = low[1] + (ear[1] - low[1]) * c.ear
      R.reach('r', hx, hy, c.ear > 0.5 && R.stage() !== 3 ? 1 : -1); if (c.ear < 0.95) moveReach(R, 'l', 900, 1230 + 26 * sh, 1 - c.ear, 1); R.hand('r', 'soft'); J('head').rotation = (0.13 + lean) * c.ear + 0.07 * c.look + 0.015 * b; J('head').y += 3 * b; J('tail').rotation = 0.08 * b; R.turn(0.35 * c.ear); R.eyes(c.ear < 0.5 || q % 3.4 > 0.5, 0, 12 * (1 - c.ear)); R.face(c.look > 0.4 ? 'oh' : 'smile')
      seat(o); const h = R.at(world, 'arm-lower-r', ...(R.stage() === 1 ? [1214, 1344] as const : [1214, 1344] as const)); conch!.position.set(h.x + 30 * c.ear, h.y - 14 + 10 * (1 - c.ear)); conch!.rotation = 0.5 * c.ear + 0.16 * sh; conch!.scale.x = Math.abs(conch!.scale.y)
    } else if (state === 'away') {
      const stand = ease(up); if (stand < 0.5) { const o = sitting(R), sw = reduced ? 0 : Math.sin(t * 2.2); J('leg-upper-l').rotation = 0.24; J('leg-upper-r').rotation = -0.24; J('leg-lower-l').rotation = -0.2 + 0.26 * sw; J('leg-lower-r').rotation = 0.2 + 0.26 * Math.sin(t * 2.2 + 1.5); J('head').rotation = 0.05 + 0.02 * sw; R.turn(q > 5 ? 0.15 : 0.75); R.eyes((t + 0.4) % 4.1 < 3.95, q > 5 ? 0 : 8, 0); R.face('smile'); J('tail').rotation += 0.08 * sw; seat({ y: o.y + 34 }); shade.visible = false }
      else { const o = rest(R, t, reduced); R.front('arm-upper-r', true); R.turn(0.8); moveReach(R, 'r', 1330, 1180 - 40 * hump(lay * 2 % 1), 1); R.hand('r', 'open'); J('body').rotation += 0.08; R.face('happy'); seat(o) }
      planks.forEach((c, i) => { const v = ease(clamp(lay * 1.9 - i * 0.3)); c.alpha = v > 0.02 ? 1 : 0; c.y = DECK - 34 + 118 * (1 - v); c.rotation = 0.22 * (1 - v) * (i % 2 ? 1 : -1); c.zIndex = i })
      boat!.position.set((EDGE + FAR) / 2 + (reduced ? 0 : 26 * Math.sin(t * 0.34)), 752 + (reduced ? 0 : 7 * Math.sin(t * 1.3))); boat!.rotation = reduced ? 0 : 0.05 * Math.sin(t * 1.1); boat!.alpha = 1
      waves.forEach((w, i) => { w.t.tilePosition.x = reduced ? 0 : t * (i ? 15 : -9); w.t.y = w.y + (reduced ? 0 : 4 * Math.sin(t * 1.1 + i * 2)) })
    } else if (state === 'nobook') {
      const wipe = reduced ? 0 : ease((q - 0.6) / 0.5) * (1 - ease((q - 3.4) / 0.5)), o = rest(R, t, reduced), land = reduced ? 1 : ease((q - 4.2) / 1.4) * (1 - ease((q - 9) / 1)), sx = 790, sy = G - 206
      if (wipe > 0) { R.front('arm-upper-r', true); moveReach(R, 'r', 1420 + 46 * Math.sin(t * 5), 1120 + 14 * Math.cos(t * 5), wipe, -1); R.hand('r', 'open'); J('body').rotation += 0.09 * wipe; R.turn(0.8 * wipe); R.eyes(true, 9 * wipe, 6 * wipe) } else if (land > 0) { R.turn(0.6 * land); R.eyes((t + 0.2) % 4 < 3.85, 9 * land, -2); R.face(q > 5.6 && q < 8 ? 'happy' : 'oh') }
      seat(o); const a = reduced ? 0 : t * 2.2; fly!.position.set(sx + (1 - land) * (210 + 40 * Math.sin(a)), sy - (1 - land) * (190 + 26 * Math.cos(a * 1.3))); const flap = reduced ? 1 : land > 0.98 ? 0.72 + 0.28 * Math.sin(t * 2.4) : 0.55 + 0.45 * Math.sin(t * 17); fly!.scale.x = fly!.scale.y * flap; fly!.rotation = 0.16 * (1 - land)
    } else {
      const wave = reduced ? 0 : clamp((t - 0.7) / 1.8), drowsy = reduced ? 1 : ease((t - 3) / 1.6), o = sitting(R), b = Math.sin(t * 1.15), nod = drowsy * hump((q - 3.4) / 2.2)
      if (wave > 0 && wave < 1) { const on = hump(wave); R.front('arm-upper-l', true); moveArm(R, 'l', R.stage() === 1 ? 1.62 : 1.95, 0.3 + 0.3 * Math.sin(t * 11), on * 1.6); R.openHand('l', on > 0.3); R.face('happy') } else R.face(drowsy > 0.5 ? 'sleepy' : 'smile')
      if (drowsy > 0.9) R.eyes(q > 1.1 && q < 2.7 && !reduced); J('head').rotation += 0.03 * b + 0.13 * nod; J('head').y += 4 * b + 30 * nod; J('body').rotation += 0.012 * b; J('tail').rotation += 0.05 * b; seat(o); glow!.alpha = 0.92 + (reduced ? 0 : 0.08 * Math.sin(t * 1.7))
    }
    box.position.set(x, y)
  }
  const fit = (w: number, h: number) => {

    if (bare) { const z = Math.min(h / 392, w / 330); world.scale.set(z); world.position.set(w / 2 - 652 * z, h * 0.97 - G * z); return }
    const f = fitStage(w, h), tall = clamp((1.05 - w / h) / 0.35), z = f.scale * (1 + 0.55 * tall) * 1.28, mid = sea ? 660 : state === 'nobook' ? 670 : 648, base = h * (sea ? 0.76 : 0.87 - 0.08 * tall); world.scale.set(z); world.position.set(w / 2 - mid * z, base - (sea ? DECK : G) * z)
    veil.width = w; veil.height = h; place?.resize?.(w, h)
    if (bg) { const hy = world.y + 400 * z, s = Math.max(w / 1380, hy / 392, (h - hy) / 492); bg.scale.set(s * (900 / bg.texture.height)); bg.position.set(w / 2, hy) }
  }
  { const s = size(); fit(s.w, s.h); draw() }
  return {
    urls: [...urls, ...(place?.urls ?? [])], ambient: reduced ? [] : ['breath'], probe: () => ({ ambientScale: ambientScale(false, reduced), particles: 0 }), shed: f => place?.shed?.(f), resize(w, h) { fit(w, h); draw() }, destroy() { tw.clear(); place?.destroy?.() },
    tick(dt) { t += dt; tw.advance(dt); if (!reduced) place?.tick(dt, t); draw() },
    trying(on) {
      if (on === want) return; want = on; if (!sea) return
      const u0 = up, l0 = lay; void tw.run(on ? 0.3 : 0.4, v => { up = u0 + ((on ? 1 : 0) - u0) * v }, EASE.inOut, on ? 0 : 0.55); void tw.run(on ? 1.5 : 0.9, v => { lay = l0 + ((on ? 0.92 : 0) - l0) * v }, EASE.inOut, on ? 0.2 : 0)
    },
  }
}
