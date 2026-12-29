// apps/web/src/components/kids/papercut/motion/symbol/symbol-scene.ts
// 유닛을 마친 순간 — 기중기가 새 조각 하나를 가져와 크게 보여 준 뒤 섬의 상징물에 붙인다. 레벨의 여섯째면 지어진 데까지가 한 번 살아 움직인다(풍차가 돌고, 기차가 나아가고, 건반이 차례로 울린다).
// 조각 그림은 그래픽 세션의 원화다(art-src/game/symbol/make_symbols.py 가 모은다). 몇째 조각인지는 부모가 넘기고, 여기서는 아무것도 저장하지 않는다.
import type { Container, Sprite, Texture } from 'pixi.js'
import { makeBodyKit, BODY_RIG } from '../body/parts'
import { fitStage } from '../castle/gate-scene'
import { SequencePlayer, type PartSpec, type Sequence, type Step } from '../castle/sequence'
import { EASE, Tweens } from '../castle/tweens'
import { ambientScale, seeded, type Feature } from '../core'
import { isCut } from '../cuts'
import { makeMachineKit } from '../machine/parts'
import type { ShellHandle, ShellHooks, ShellIO } from '../MomentShell'
import type { SceneContext } from '../PixiStage'
import { friendRig, type FriendInput } from '../rig/friend-rig'
import { pipRig } from '../rig/pip-rig'
import { TRICK_ATLAS, trickActor } from '../grow/trick-actor'
import { castSheet, groupOf } from '../grow/cast'
import { companions, leadNow } from '../grow/growth'
import { finale, finaleMates, type Ending } from '../grow/finale'
import { glad, rest } from '../grow/stances'
import type { TrickWord } from '../grow/tricks'
import { PIECES, SYMBOLS, viewOf, type SymbolIsland } from './plan'
import sequences from './symbol-sequences.json'
import { airNow, fallOf, gradeOf, isDark, worldTier } from '../world/air'
import { grounded, groundMark, groundPair, oneSheet } from '../world/ground'

/** atlas = 그 섬의 조각 한 장(<이름>-atlas). 핍은 관절 핍(body-atlas), 갈고리와 색종이는 기계 부품(machine-atlas) */
export type SymbolAssets = { atlas: string; pip: string; machine: string; sky: string; field: string; /** 그 섬의 친구(있는 섬만) */ friend?: FriendInput }
export const SYMBOL_SEQUENCES = sequences as Record<keyof typeof sequences, Sequence>
export const SYMBOL_CATALOG: Record<string, PartSpec> = {
  crane: { moves: ['bring', 'place'], uses: ['growth', 'learn', 'story'] },
  piece: { moves: ['set'], uses: ['growth'] },
  symbol: { moves: ['alive'], uses: ['growth'] },
  pip: { moves: ['look', 'cheer', 'trick'], uses: ['learn', 'story', 'growth'] },
  line: { moves: ['say'], uses: ['growth'] },
}
export const GROUND = 640
/** 상징물이 서는 자리와 채울 넓이 · 새 조각을 크게 보여 주는 자리 */
/** 성에 불이 들어오는 자리(다 지은 모습의 너비 · 높이에 대한 비율: 창 둘, 등 셋). 그 자리에 조각이 붙어 있을 때만 켜진다 */
export const CASTLE_LIGHTS = [[0.345, 0.25, 1], [0.645, 0.25, 1], [0.358, 0.13, 0.7], [0.63, 0.13, 0.7], [0.973, 0.13, 0.7]] as const
export const SITE = { x: 772, w: 620, h: 500 } as const
export const SHOW = { x: 470, y: 330, size: 210 } as const
const lerp = (a: number, b: number, k: number) => a + (b - a) * k, clamp = (k: number) => Math.min(1, Math.max(0, k))
/** 한 번 솟았다 내려오는 물결: i 번째가 조금씩 늦게 */
export const ripple = (k: number, i: number, n: number) => Math.sin(Math.PI * clamp((k * 1.5 - (i / Math.max(1, n)) * 0.9) / 0.6))

export async function buildSymbolScene(ctx: SceneContext, io: ShellIO, input: { assets: SymbolAssets; island: SymbolIsland; /** 이번 것까지 붙은 조각 수(1~30) */ n: number; picture?: string; /** 레벨을 마치며 처음 보여 주는 재주(symbol-trick) */ trick?: TrickWord; /** 실로폰 건반 하나가 울릴 때(0~4) */ note?: (step: number) => void }): Promise<ShellHandle> {
  const { PIXI, root, size, reduced } = ctx
  const A = grounded(input.assets, input.island), plan = SYMBOLS[input.island], n = Math.min(30, Math.max(1, Math.round(input.n))), urls = [A.atlas, A.pip, A.machine, A.sky, A.field, ...(input.picture ? [input.picture] : []), ...(A.friend ? [A.friend.atlas] : []), ...(input.trick ? [TRICK_ATLAS] : [])]
  // 섬의 단계(PLAY_DESIGN_BASELINE 「세계도 함께 오른다」): 2 = 땅에 드리운 그림자와 따라 도는 소품 · 3 = 빛이 한 번 훑고, 어두우면 창에 불이 든다. 길이는 같다
  const tier = worldTier(input.island), air = airNow(), W = (n: string) => `/kids/papercut/world/${n}.webp`, peak = groundMark(A.sky), extra = tier === 1 ? [] : input.island === 4 ? [W('prop-pinwheel')] : input.island === 6 ? [W('prop-lamp'), W('light')] : []
  // 앞선 주인공들은 떠나지 않는다: 유닛을 마칠 때마다 「나」의 곁에서 같이 기뻐한다
  const by = companions(); await PIXI.Assets.load([...urls, ...extra, ...(peak ? [peak] : []), ...by.flatMap(w => (w === 'pip' ? [] : [castSheet(w)]))])
  const flatLight = isCut('glow')
  const tex = (u: string) => PIXI.Assets.get<Texture>(u), tw = new Tweens(reduced), rnd = seeded(41), body = makeBodyKit(PIXI, tex(A.pip)), tools = makeMachineKit(PIXI, tex(A.machine)), sheet = tex(A.atlas)
  const { sky, field, mark } = groundPair(PIXI, tex(A.sky), tex(A.field), peak ? tex(peak) : null)
  const world = new PIXI.Container(), back = new PIXI.Container(), site = new PIXI.Container(), front = new PIXI.Container(), fx = new PIXI.Container()
  root.addChild(sky, ...(mark ? [mark] : []), field, world); const flat = oneSheet(ctx, mark ? [sky, mark, field] : [sky, field]); world.addChild(back, site, front, fx)

  // ── 상징물: 붙은 조각은 제자리에, 새 조각은 갈고리에 ──
  const view = viewOf(plan, n, SITE), at = (i: number) => ({ x: SITE.x + (plan.pieces[i].cx - view.x) * view.zoom, y: GROUND + (plan.pieces[i].cy - view.y) * view.zoom })
  const cut = (i: number) => { const p = plan.pieces[i], s = new PIXI.Sprite(new PIXI.Texture({ source: sheet.source, frame: new PIXI.Rectangle(p.x, p.y, p.w, p.h) })); s.anchor.set(0.5); return s }
  const pieces = Array.from({ length: n }, (_, i) => { const s = cut(i), p = at(i); s.scale.set(view.zoom); s.position.set(p.x, p.y); site.addChild(s); return s })
  const fresh = pieces[n - 1], home = at(n - 1), P = plan.pieces[n - 1], bigZoom = Math.min(SHOW.size / Math.max(P.w, P.h), 2.2)
  // 새 조각이 들어갈 자리를 옅게
  const slot = cut(n - 1); slot.scale.set(view.zoom); slot.position.set(home.x, home.y); slot.tint = 0x27506b; slot.alpha = 0.22; site.addChildAt(slot, n - 1)
  // 그늘은 땅에 닿은 조각의 너비만큼
  const wide = pieces.filter((s, i) => at(i).y + s.height / 2 > GROUND - 24).reduce((m, s) => ({ a: Math.min(m.a, s.x - (s.width / 2)), b: Math.max(m.b, s.x + s.width / 2) }), { a: 9999, b: -9999 })
  back.addChild(new PIXI.Graphics().ellipse((wide.a + wide.b) / 2, GROUND + 2, (wide.b - wide.a) / 2 + 14, 13).fill({ color: 0x2c4a1c, alpha: 0.26 }))

  // ── 단계 2 · 3 ──
  /** 지금까지 붙은 모습을 한 장으로: 땅 그림자와 훑는 빛이 같은 꼴을 쓴다 */
  const FRAME = { x: SITE.x - 420, y: GROUND - 560, w: 840, h: 580 } as const; let shape: Texture | null = null
  const lying = new PIXI.Sprite(), shine = new PIXI.Container(), band = new PIXI.Sprite(tier === 3 ? tex(extra[1]) : PIXI.Texture.EMPTY), stencil = new PIXI.Sprite()
  const cast = (count: number) => { if (tier === 1) return; const box = new PIXI.Container(); for (let i = 0; i < count; i++) { const s = cut(i), p = at(i); s.scale.set(view.zoom); s.position.set(p.x, p.y); box.addChild(s) } const t = ctx.app.renderer.generateTexture({ target: box, frame: new PIXI.Rectangle(FRAME.x, FRAME.y, FRAME.w, FRAME.h), resolution: 1 }); box.destroy({ children: true }); lying.texture = stencil.texture = t; shape?.destroy(true); shape = t }
  if (tier > 1) {
    lying.anchor.set(0, (GROUND - FRAME.y) / FRAME.h); lying.position.set(FRAME.x + 6, GROUND); lying.tint = 0x16321c; lying.alpha = tier === 3 ? 0.3 : 0.34; lying.scale.set(1, -0.2); lying.skew.x = -0.62; back.addChild(lying); cast(n - 1)
    if (tier === 3) { band.anchor.set(0.5); band.width = 300; band.height = 2600; band.tint = 0xffdf9a; band.rotation = 0.34; band.blendMode = 'add'; stencil.position.set(FRAME.x, FRAME.y); shine.addChild(band, stencil); band.mask = stencil; shine.visible = false; front.addChildAt(shine, 0) }
  }
  // 곁의 소품: 섬 4 바람개비 둘이 풍차와 같이 돈다 · 섬 5 건널목 막대가 기차가 지날 때 내려온다 · 섬 6 등 둘
  const spins: Sprite[] = [], arm = new PIXI.Container()
  const shadeAt = (x: number, y: number, r: number) => back.addChild(new PIXI.Graphics().ellipse(x + r * 0.5, y + 1, r, r * 0.2).fill({ color: 0x16321c, alpha: 0.28 }))
  if (tier === 2 && input.island === 4) for (const [x, y, k] of [[1236, GROUND - 26, 0.5], [1204, GROUND - 6, 0.36]]) { shadeAt(x, y, 24 * k); back.addChild(new PIXI.Graphics().rect(x - 3, y - 170 * k, 6, 170 * k).fill(0xf2dcb4)); const s = new PIXI.Sprite(tex(extra[0])); s.anchor.set(0.5); s.scale.set(k * 0.8); s.position.set(x, y - 170 * k); back.addChild(s); spins.push(s) }
  if (tier === 2 && input.island === 5) { const x = 1246, y = GROUND - 14; shadeAt(x, y, 22); back.addChild(new PIXI.Graphics().rect(x - 6, y - 96, 12, 96).fill(0x5b5f78).rect(x - 6, y - 96, 4, 96).fill({ color: 0xffffff, alpha: 0.25 }).roundRect(x - 13, y - 14, 26, 14, 4).fill(0x474b62)); const bar = new PIXI.Graphics(); for (let i = 0; i < 5; i++) bar.rect(-14 - i * 26, -6, -26, 12).fill(i % 2 ? 0xfff4e4 : 0xe4574a); bar.rect(-144, -6, 158, 4).fill({ color: 0xffffff, alpha: 0.25 }).circle(0, 0, 11).fill(0xffc64a).circle(0, 0, 5).fill(0x474b62); arm.addChild(bar); arm.position.set(x, y - 84); arm.rotation = 1.25; back.addChild(arm) }
  const bulbs: { s: Sprite; a: number }[] = [], dark = tier === 3 && isDark(air.time)
  const bulb = (x: number, y: number, r: number, a: number, to: Container, ry = r) => { const s = new PIXI.Sprite(tex(extra[1])); s.anchor.set(0.5); s.blendMode = 'add'; s.tint = 0xffbf5c; s.width = r * 2; s.height = ry * 2; s.position.set(x, y); s.alpha = 0; to.addChild(s); bulbs.push({ s, a }) }
  if (tier === 3) {
    for (const [x, y, h] of [[1252, GROUND - 20, 190], [404, GROUND - 26, 170]]) { shadeAt(x, y, 24); const s = new PIXI.Sprite(tex(extra[0])); s.anchor.set(0.5, 0.97); s.scale.set(h / s.texture.height); s.position.set(x, y); back.addChild(s); if (dark) { bulb(x, y - h * 0.8, 90, 0.8, back); bulb(x, y, 130, 0.5, back, 34) } }
    if (dark) for (const [u, v, k] of CASTLE_LIGHTS) { const px = (u - 0.5) * plan.w, py = -v * plan.h; if (plan.pieces.slice(0, n).some(q => Math.abs(q.cx - px) < q.w / 2 + 6 && Math.abs(q.cy - py) < q.h / 2 + 6)) bulb(SITE.x + (px - view.x) * view.zoom, GROUND + (py - view.y) * view.zoom, 92 * k, 0.85, front) }
    if (air.time !== 'day' || air.weather !== 'clear') { const g = gradeOf(air); sky.tint = field.tint = g; if (mark) mark.tint = g; site.tint = [16, 8, 0].reduce((o: number, s: number) => o | (Math.round((((g >> s) & 255) + 2 * 255) / 3) << s), 0) }
  }
  const fall = tier === 3 ? fallOf(ctx, reduced ? 'clear' : air.weather, 0.8) : null; if (fall) root.addChild(fall.view)
  const world2 = (big: number) => {
    if (tier === 1) return
    for (const [i, s] of spins.entries()) s.rotation = reduced ? 0 : clock * (0.9 + i * 0.4) + 5 * big
    arm.rotation = 1.25 * (1 - Math.min(1, big * 1.6)); for (const [i, b] of bulbs.entries()) b.s.alpha = Math.min(1, b.a * (reduced ? 1 : Math.min(1, Math.max(0, clock * 1.6 - i * 0.12))) * (0.94 + 0.06 * Math.sin(clock * 2.6 + i * 1.9)) + 0.2 * big)
    if (tier === 3) { shine.visible = alive >= 0 && !reduced && !flatLight; if (shine.visible) band.position.set(lerp(FRAME.x - 160, FRAME.x + FRAME.w + 160, clamp(alive * 1.25)), GROUND - 260) }
  }

  // ── 갈고리 · 줄 · 낱말 그림표 ──
  const hook = new PIXI.Container(), rope = new PIXI.Graphics().rect(-3, -1200, 6, 1200).fill(0x5b3516), claw = tools.sprite('hook', 0.5, 0); claw.scale.set(claw.scale.x * 0.8)
  const sling = new PIXI.Graphics()
  hook.addChild(sling, rope, claw); front.addChild(hook)
  const card = new PIXI.Container(); hook.addChild(card)
  if (input.picture) { // 방금 마친 유닛의 낱말. 조각의 이름이 아니라는 것이 보이게 따로 단 종이표
    const t = tex(input.picture), pic = new PIXI.Sprite(t); pic.anchor.set(0.5); pic.scale.set(84 / Math.max(t.width, t.height)); pic.y = 74
    card.addChild(new PIXI.Graphics().roundRect(-56, 28, 116, 104, 14).fill({ color: 0x4a3018, alpha: 0.2 }), new PIXI.Graphics().roundRect(-58, 22, 116, 104, 14).fill(0xfffaf0), pic)
  }
  let carry: { x: number; y: number; z: number } = { x: SHOW.x, y: -260, z: bigZoom }, held = true
  const hang = (swing: number) => { const top = (P.h * carry.z) / 2; fresh.position.set(carry.x + swing * 26, carry.y); fresh.scale.set(carry.z); fresh.rotation = swing * 0.09; hook.position.set(carry.x, carry.y - top - 96); hook.rotation = -swing * 0.03; const hw = (P.w * carry.z) * 0.34; sling.clear().moveTo(swing * 26 - hw, 100).lineTo(0, 56).lineTo(swing * 26 + hw, 100).stroke({ width: 4, color: 0x8a5a2c })
    // 그림표는 조각을 가리지 않게 그 왼쪽에
    const cx = -(P.w * carry.z) / 2 - 78; card.position.set(cx, 66); if (input.picture) sling.moveTo(0, 6).lineTo(cx, 90).stroke({ width: 3, color: 0x8a5a2c }) }

  // ── 핍 ──
  const pip = pipRig(PIXI, BODY_RIG, body.sprite, 330), feet = { x: 196, y: GROUND }; pip.view.position.set(feet.x, feet.y)
  const shade = new PIXI.Graphics().ellipse(feet.x, GROUND, 70, 10).fill({ color: 0x2c4a1c, alpha: 0.28 }); back.addChild(shade); front.addChildAt(pip.view, 0)
  // 재주를 부리는 핍. 그때만 서 있는 핍과 자리를 바꾼다
  const star = input.trick ? trickActor(PIXI, { pip: tex(A.pip), props: tex(TRICK_ATLAS) }, 330, { reduced }) : null; if (star) { star.view.position.set(feet.x + 40, feet.y); star.view.visible = false; front.addChild(star.view) }
  const swap = (on: boolean) => { if (star) { star.view.visible = on; pip.view.visible = shade.visible = !on } }
  const pal = A.friend ? friendRig(PIXI, A.friend.name, tex(A.friend.atlas), 270) : null, spot = { x: 1060, y: GROUND + 6 }
  if (pal) { back.addChild(new PIXI.Graphics().ellipse(spot.x, spot.y, 58, 9).fill({ color: 0x2c4a1c, alpha: 0.28 })); front.addChildAt(pal.view, 0); pal.view.position.set(spot.x, spot.y) }
  const mates = by.map((w, i) => { const h = 206, x = [100, groupOf(leadNow()) === 3 ? 418 : 356][i], y = GROUND - 12, R = pipRig(PIXI, BODY_RIG, body.sprite, h, w); back.addChild(new PIXI.Graphics().ellipse(x, y, 44, 7).fill({ color: 0x2c4a1c, alpha: 0.24 }), R.view); return { R, x, y, k: h / BODY_RIG.height } })
  let joy = 0, clock = 0, endAt = -1; const ending: Ending = n % 6 ? 'unit' : n === PIECES ? 'island' : 'level'
  const pose = () => {
    for (const [i, m] of mates.entries()) { const o = rest(m.R, clock + 1.1 + i, reduced), with_ = endAt < 0 ? { joy, gaze: 0 } : finaleMates(pip.stage(), ending, reduced ? 9 : clock - endAt - i * 0.12), hop = reduced ? 0 : Math.abs(Math.sin(clock * 6 + i * 1.4)) * 120 * with_.joy; m.R.turn(held ? 0.7 : 0.4 + 0.4 * with_.gaze * (1 - with_.joy)); if (with_.gaze > with_.joy) { m.R.joint('head').rotation -= 0.12 * with_.gaze; m.R.eyes(true, 8, -12 * with_.gaze) } if (with_.joy > 0.05) { glad(m.R, with_.joy, 0); m.R.face('happy') } m.R.view.position.set(m.x + o.x * m.k, m.y + (o.y - hop) * m.k) }
    if (pal) { pal.pose(clock, { joy, look: held ? -1 : -0.4, still: reduced }); pal.view.y = spot.y - (feet.y - pip.view.y) * 0.8 }
    if (endAt >= 0) { const q = finale(pip, ending, clock - endAt, clock, reduced), u = 330 / BODY_RIG.height; pip.view.position.set(feet.x + q.x * u, feet.y + q.y * u); pip.view.scale.set(u * q.sx, u * q.sy); pip.view.rotation = q.r; return }
    pip.reset(); const b = reduced ? 0 : Math.sin(clock * 2.4), up = joy
    pip.joint('head').rotation = 0.018 * b + (held ? -0.05 + 0.07 * clamp((carry.x - SHOW.x) / 300) : 0); pip.joint('tail').rotation = 0.05 * b + 0.12 * up * Math.sin(clock * 9)
    if (held) { pip.front('arm-upper-r', true); pip.joint('arm-upper-r').rotation = -1.35; pip.joint('arm-lower-r').rotation = -0.2 + 0.08 * b } // 저기 — 조각을 가리킨다
    glad(pip, up, Math.sin(clock * 9), 1.3)
  }

  // ── 살아 움직임 ──
  /** 늘 옅게 움직이는 크기(0~1)와 한 번의 큰 움직임 k(0→1) */
  let alive = -1, since = 0
  const played = new Set<number>()
  const live = () => {
    const set = held ? n - 1 : n, amb = ambientScale(io.listening(), reduced) * 0.5, k = alive < 0 ? 0 : alive, big = alive < 0 ? 0 : Math.sin(Math.PI * clamp(k)), Z = view.zoom
    // 떨어져 선 것이 많은 섬에서는 통째로 물결치지 않는다(집이 떠 보인다)
    const hopOf = input.island <= 2 ? 15 : input.island === 4 ? 6 : input.island === 5 && set <= 6 ? 12 : 0
    for (let i = 0; i < set; i++) { const s = pieces[i], p = at(i); s.position.set(p.x, p.y); s.rotation = 0; s.scale.set(Z); if (alive >= 0) s.y -= hopOf * ripple(k, i, set) }
    const has = (l: number, u: number) => (l - 1) * 6 + u - 1 < set, el = (l: number, u: number) => pieces[(l - 1) * 6 + u - 1]
    const around = (l: number, us: readonly number[], c: { x: number; y: number }, a: number) => { for (const u of us) if (has(l, u)) { const s = el(l, u), p = at((l - 1) * 6 + u - 1), dx = p.x - c.x, dy = p.y - c.y; s.position.set(c.x + dx * Math.cos(a) - dy * Math.sin(a), c.y + dx * Math.sin(a) + dy * Math.cos(a)); s.rotation = a } }
    // 붙기 전에는 돌지 않는다 — 돌아간 날개 사이로 새 날개가 어긋나 붙지 않게
    const turn = (held || reduced ? 0 : (clock - since) * 0.35) + (alive < 0 ? 0 : 2 * Math.PI * EASE.inOut(clamp(k)))
    switch (input.island) {
      case 1: // 소라: 바람길이 너울거리고 깃발이 나부끼고 나팔이 까딱인다
        for (let u = 1; u <= 6; u++) if (has(3, u)) { const s = el(3, u), a = Math.sin(clock * 3 + u * 0.7) * (amb + big); s.x += 5 * a; s.scale.x = Z * (1 + 0.05 * a) }
        for (let u = 2; u <= 5; u++) if (has(5, u)) el(5, u).skew.y = 0.1 * Math.sin(clock * 5 + u) * (amb + big)
        around(4, [1, 2, 3, 4, 5, 6], at(18), 0.07 * big * Math.sin(k * 6 * Math.PI))
        break
      case 2: if (has(5, 6)) el(5, 6).skew.y = 0.12 * Math.sin(clock * 4) * (amb + big); break // 탑: 물결은 위의 ripple, 꼭대기 깃발
      case 3: { // 다리: 건반이 왼쪽부터 한 칸씩 울린다. 채가 까딱인다
        const bars: Sprite[] = []; for (let l = 1; l <= 4; l++) for (let u = 3; u <= 6; u++) if (has(l, u)) bars.push(el(l, u))
        if (alive >= 0) { bars.forEach((s, i) => { const j = clamp((k * 1.15 - i / bars.length) * 5); s.y -= 26 * Math.sin(Math.PI * j); if (j > 0 && !played.has(i)) { played.add(i); if (!reduced) input.note?.(i % 5) } }) }
        for (const u of [3, 4]) if (has(5, u)) el(5, u).rotation = 0.14 * big * Math.sin(k * 10 * Math.PI + u)
        break
      }
      case 4: // 풍차: 날개 넷이 축을 돌고 톱니가 맞물려 돈다
        if (has(3, 2)) around(3, [3, 4, 5, 6], at(13), turn)
        for (let u = 1; u <= 6; u++) if (has(4, u)) el(4, u).rotation = (u % 2 ? 1 : -1) * turn * 0.9
        break
      case 5: { // 기차역: 바퀴가 구르고 기차가 앞뒤로 나아간다. 신호등이 차례로 밝다
        const go = alive < 0 ? 0 : -34 * Math.sin(2 * Math.PI * clamp(k)); for (let u = 1; u <= 6; u++) if (has(3, u)) { const s = el(3, u); s.x += go; if (u >= 4) s.rotation = go / 14 }
        for (let u = 4; u <= 6; u++) if (has(2, u)) { const lit = Math.floor(clock * 1.4) % 3 === u - 4; el(2, u).tint = lit || reduced ? 0xffffff : 0xb8a9a9 }
        break
      }
      case 6: { // 성: 문 두 짝이 열렸다 닫히고 깃발과 깃발 줄이 나부낀다
        for (const [u, m] of [[2, -1], [3, 1]] as const) if (has(1, u)) { const s = el(1, u), w = s.texture.width * Z; s.scale.x = Z * (1 - 0.72 * big); s.x += m * w * 0.36 * big }
        for (const u of [1, 2]) if (has(5, u)) el(5, u).skew.y = 0.1 * Math.sin(clock * 4 + u * 1.7) * (amb + big)
        if (has(5, 6)) { const s = el(5, 6); s.skew.x = 0.07 * Math.sin(clock * 3.2) * (amb + big) }
        break
      }
    }
  }

  const off = new Set<Feature>(), bits: { s: Sprite; vx: number; vy: number; g: number; spin: number; life: number; max: number }[] = []
  const burst = (kind: 'puff' | 'confetti', x: number, y: number, c: number, spread: number) => {
    if (reduced || off.has('particles')) return
    for (let i = 0; i < c; i++) { const s = tools.sprite(kind === 'puff' ? 'puff' : (['bitA', 'bitB', 'bitC'] as const)[i % 3]); s.position.set(x + (rnd() - 0.5) * spread, y); s.scale.set(s.scale.x * (0.5 + rnd() * 0.7)); fx.addChild(s); const a = -Math.PI * (0.1 + 0.8 * rnd()), v = kind === 'puff' ? 60 + rnd() * 70 : 220 + rnd() * 260; bits.push({ s, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: kind === 'puff' ? 0 : 560, spin: (rnd() - 0.5) * 8, life: 0, max: kind === 'puff' ? 0.6 : 1.4 }) }
  }
  const over = (instant: boolean, dur: number, on: (k: number) => void, ease: (t: number) => number) => { if (instant) on(1); else { on(ease(0)); void tw.run(dur, on, ease) } }
  const perform = (s: Step, instant: boolean, hooks: ShellHooks) => {
    if (!instant && s.sound) hooks.sound(s.sound)
    switch (`${s.part}.${s.move}`) {
      case 'line.say': if (!instant) hooks.say(); break
      case 'pip.look': break
      case 'pip.cheer': if (!short_) { endAt = clock; joy = 1; break } over(instant, 0.22, k => { joy = k }, EASE.out); if (!instant) void tw.run(0.5, k => { pip.view.y = feet.y - 46 * Math.sin(Math.PI * k) }, EASE.linear); break
      case 'pip.trick': if (!star || !input.trick) break; swap(true); if (instant) star.still(null); else if (reduced) star.still(input.trick); else void star.play(input.trick, 2250); break
      case 'crane.bring': over(instant, 0.62, k => { carry = { x: SHOW.x, y: lerp(-260, SHOW.y, k), z: bigZoom } }, EASE.out); break
      case 'crane.place': { const y0 = SHOW.y; over(instant, 0.58, k => { const e = EASE.inOut(k); carry = { x: lerp(SHOW.x, home.x, e), y: lerp(y0, home.y, EASE.in(k)) - 70 * Math.sin(Math.PI * k), z: lerp(bigZoom, view.zoom, e) } }, EASE.linear); break }
      case 'piece.set': {
        held = false; since = clock; slot.visible = false; cast(n); const y0 = hook.y; fresh.rotation = 0; over(instant, 0.45, k => { hook.y = y0 - 900 * k }, EASE.in)
        if (!instant) { burst('puff', home.x, home.y + (P.h * view.zoom) / 2, 8, P.w * view.zoom); void tw.run(0.32, k => { const q = Math.sin(Math.PI * k); fresh.scale.set(view.zoom * (1 + 0.14 * q), view.zoom * (1 - 0.12 * q)) }, EASE.linear) }
        break
      }
      case 'symbol.alive': if (reduced || instant) break; played.clear(); burst('confetti', SITE.x, GROUND - 260, 26, 420); void tw.run(1.55, k => { alive = k >= 1 ? -1 : k }, EASE.linear); break
    }
  }
  let short_ = false
  const relayout = (w: number, h: number) => {
    const fit = fitStage(w, h)
    world.position.set(fit.x, fit.y); world.scale.set(fit.scale)
    let z = Math.max(w / 1500, h / 900, fit.scale * 1.05), y = fit.y + 548 * fit.scale
    if (y - 558 * z > 0) y = 558 * z
    if (y + 342 * z < h) z = Math.max(z, (h - y) / 342)
    for (const s of mark ? [sky, mark, field] : [sky, field]) { s.scale.set(z); s.position.set(w / 2, y) } flat.print(w, h)
    io.onFit(fit)
  }
  const s0 = size(); relayout(s0.w, s0.h)
  /** 짧은 판은 조각이 이미 매달린 데서 시작한다 */
  const draw = () => { pose(); live(); world2(alive < 0 ? 0 : Math.sin(Math.PI * clamp(alive))); const v = size(); fall?.tick(clock, v.w, v.h); if (held) hang(reduced ? 0 : Math.sin(clock * 3.1) * 0.5) }
  draw()
  let player: SequencePlayer | null = null
  return {
    urls, used: () => ['symbol', ...tools.used()], ambient: reduced ? [] : ['breath', 'symbol'], probe: () => ({ ambientScale: ambientScale(io.listening(), reduced), particles: bits.length }),
    shed(f) { off.add(f); if (f === 'particles') fall?.thin() }, resize: relayout, destroy() { flat.clear(); tw.clear(); player = null; shape?.destroy(true); fall?.destroy() },
    tick(dt) {
      clock += dt; draw(); star?.tick(dt); tw.advance(dt); player?.advance(dt); shade.alpha = Math.max(0.3, 1 - (feet.y - pip.view.y) / 160)
      for (let i = bits.length - 1; i >= 0; i--) { const b = bits[i]; b.life += dt; if (b.life >= b.max) { b.s.destroy(); bits.splice(i, 1); continue } b.vy += b.g * dt; b.s.x += b.vx * dt; b.s.y += b.vy * dt; b.s.rotation += b.spin * dt; b.s.alpha = 1 - (b.life / b.max) ** 2 }
    },
    play(name, hooks) { return new Promise<void>(res => { const q = SYMBOL_SEQUENCES[name as keyof typeof sequences]; if (!q) { res(); return } short_ = name.endsWith('short'); if (short_) carry = { x: SHOW.x, y: SHOW.y, z: bigZoom }; player = new SequencePlayer(q, (s, i) => perform(s, i, hooks), () => { player = null; res() }) }) },
    skip() { if (player) { tw.finish(); player.skip() } },
  }
}
