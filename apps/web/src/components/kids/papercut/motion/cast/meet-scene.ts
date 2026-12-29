// apps/web/src/components/kids/papercut/motion/cast/meet-scene.ts
// 다음 무리를 만나는 장면(섬 3 · 5 를 마친 뒤, PLAY_CHARACTER_GROWTH_DESIGN §13) — 지금 주인공이 앞장서 오고, 다음 넷이 저마다의 걸음과 인사로 따라 들어와 선다.
// 처음부터 첫째가 한 발 나와 있어 아무것도 고르지 않고 넘어가도 된다. 다른 아이를 누르면 그 아이가 나와 인사한다. 글도 시계도 재촉도 없다.
// 앞선 주인공은 떠나지 않는다: 마지막에 새 주인공과 손을 맞잡고, 뒤에도 곁 친구로 나온다.
import { buildHomeScene } from '../world/home-scene'
import type { Container, Graphics, Sprite, Texture } from 'pixi.js'
import { BODY_RIG, makeBodyKit } from '../body/parts'
import { fitStage, type Fit, type HitBox } from '../castle/gate-scene'
import { EASE, Tweens } from '../castle/tweens'
import { ambientScale } from '../core'
import { artSheet, BODY_SHEET, castOf, type Group, type Who } from '../grow/cast'
import { hello, rest, step } from '../grow/stances'
import type { SceneContext, SceneHandle } from '../PixiStage'
import { withPick } from '../rig/layered-art'
import { pipRig, type PipRig } from '../rig/pip-rig'
import { animeNow, homePlace } from '../world/anime'
import { buildPlace } from '../world/place'
import { groundPair } from '../world/ground'

const P = '/kids/papercut', SKY = `${P}/weather/sky-bg.webp`, FIELD = `${P}/weather/field.webp`
/** 들어와 다 설 때까지(ms). 섬을 떠나는 장면(leave-meet)과 더해 앞의 5.4초를 넘지 않는다 */
export const MEET_MS = 2400
const GROUND = 668, FRONT = 730
/** 장면에 서는 자리: 거쳐 온 아이들은 왼쪽, 다음 무리는 오른쪽에 고르게 */
export function meetSpots(before: number, next: number): { before: number[]; next: number[] } {
  if (!before) return { before: [], next: Array.from({ length: next }, (_, i) => 640 + (i - (next - 1) / 2) * 268) } // 처음 만날 때는 넷뿐이다
  const left = before > 1 ? 352 : 236, gap = Math.min(250, (1210 - left - 130) / Math.max(1, next)), mid = (left + 130 + 1210) / 2
  return { before: before > 1 ? [122, 292] : [166], next: Array.from({ length: next }, (_, i) => mid + (i - (next - 1) / 2) * gap) }
}
export type MeetHandle = SceneHandle & { hits: { who: Who; box: HitBox }[]; enter: (sound: (n: string) => void) => Promise<void>; choose: (w: Who, sound: (n: string) => void) => void; done: (sound: (n: string) => void) => Promise<void>; skip: () => void; /** 앞에 나온 아이가 말한다. now 는 말이 시작된 뒤의 초, talk 는 말하는 토막. null 을 주면 입을 다문다 */ tell: (t: { now: () => number; talk: readonly (readonly [number, number])[] } | null) => void }

/** 넷이 서는 차례. 그 무리의 넷이 아니면 정한 차례 */
export const standing = (group: Group, order?: readonly Who[]): Who[] => { const given = castOf(group); return order && order.length === given.length && given.every(w => order.includes(w)) ? [...order] : given }

export async function buildMeetScene(ctx: SceneContext, input: { group: Group; before: readonly Who[]; /** 넷이 서는 차례(나이대). 그 무리의 넷이 아니면 정한 차례 */ order?: readonly Who[]; onFit: (f: Fit) => void }): Promise<MeetHandle> {
  const { PIXI, root, size, reduced } = ctx, next = standing(input.group, input.order), /* 처음 고를 때는 넷이 가벼운 벌로 선다. 고른 아이의 온 벌은 고른 뒤에 받는다 */ thin = <T>(f: () => T): T => (!input.before.length && input.group === 1 ? withPick(f) : f()), sheets = thin(() => [...next, ...input.before].flatMap(w => artSheet(w) ?? []))
  // 만나는 곳도 그 무리의 홈이다: 둘째는 겹과 또렷한 그림자, 셋째는 돌길과 빛 두 겹. 첫 무리는 지금 홈의 그림 세 장. 홈을 세우지 못하면 들판에서 만난다
  const hill = new PIXI.Container(), fresh = [...next, ...input.before].every(w => animeNow(w)), deck = fresh ? await buildPlace({ ...ctx, root: hill }, homePlace(input.group), true) : null
  const place = deck ? { urls: deck.urls, shed: deck.shed, destroy: deck.destroy, resize(w: number, h: number) { const f = fitStage(w, h); deck.resize(w, h, { x: f.x + 640 * f.scale, y: f.y + 700 * f.scale, px: 1010, py: 1040 }) } } : await buildHomeScene({ ...ctx, root: hill }, { tier: input.group, marks: 0, time: 'day', clear: true }).catch(() => null)
  await PIXI.Assets.load([SKY, FIELD, BODY_SHEET, ...sheets]); const tex = (u: string) => PIXI.Assets.get<Texture>(u), tw = new Tweens(reduced), kit = makeBodyKit(PIXI, tex(BODY_SHEET)), spots = meetSpots(input.before.length, next.length)
  const { sky, field } = groundPair(PIXI, tex(SKY), tex(FIELD)), world = new PIXI.Container(); world.sortableChildren = true; root.addChild(sky, field, hill, world); sky.visible = field.visible = !place
  // 고르는 것은 앞의 넷이다: 뒤는 옅은 종이 한 장 너머로 물린다
  const haze = new PIXI.Graphics().rect(0, 0, 10, 10).fill(0xf6fbff); haze.alpha = 0.34; if (place && !deck) hill.addChild(haze)
  // 이 순간의 움직임은 여섯 아이의 것이다. 뒤는 한 장으로 찍어 두고 다시 그리지 않는다
  let shot: { s: Sprite; t: Texture } | null = null
  const print = (w: number, h: number) => { if (!place || deck) return; shot?.s.destroy(); shot?.t.destroy(true); hill.visible = true; const t = ctx.app.renderer.generateTexture({ target: hill, frame: new PIXI.Rectangle(0, 0, w, h), resolution: ctx.app.renderer.resolution }); hill.visible = false; shot = { t, s: new PIXI.Sprite(t) }; root.addChildAt(shot.s, 0) }
  type Actor = { who: Who; P: PipRig; box: Container; shade: Graphics; x: number; from: number; h: number; walk: number; at: number; out: number; hi: number; t0: number; face: 1 | -1 }
  const make = (who: Who, x: number, from: number, h: number, i: number): Actor => { const R = thin(() => pipRig(PIXI, BODY_RIG, kit.sprite, h, who)), box = new PIXI.Container(), shade = new PIXI.Graphics().ellipse(0, 0, h * 0.24, h * 0.035).fill({ color: fresh ? 0x5a2c2a : 0x2c4a1c, alpha: 0.28 }); box.label = 'mover' /* 상자가 간 거리로 발을 바꾼다(rig/pose-body) */; box.addChild(shade, R.view); world.addChild(box); return { who, P: R, box, shade, x, from, h, walk: 0, at: 0, out: 0, hi: -1, t0: i * 0.83, face: 1 } }
  // 거쳐 온 아이는 왼쪽에서, 다음 무리는 그 뒤를 따라 같은 쪽에서 걸어 들어와 지나쳐 선다
  const old = input.before.map((w, i) => make(w, spots.before[i], -190 - 120 * (input.before.length - 1 - i), i === input.before.length - 1 ? 300 : 262, i)), four = next.map((w, i) => make(w, spots.next[i], -330 - 190 * (next.length - 1 - i), 346, i + 2)), all = [...old, ...four]
  /** 하나 걸러 한 발 뒤에 서서 뿔과 귀가 서로 가리지 않는다 */
  const ground = (a: Actor) => GROUND - (four.indexOf(a) % 2 === 1 ? 46 : 0)
  let clock = 0, chosen: Who = next[0], ended = 0, entered = false, telling: { who: Who; now: () => number; talk: readonly (readonly [number, number])[] } | null = null, said = 0
  const draw = () => {
    for (const a of all) {
      const pick = a.who === chosen && four.includes(a), going = a.walk > 0 && a.walk < 1, k = a.h / BODY_RIG.height
      // 도착 뒤 옆걸음으로 체중을 받고, 발이 멎은 다음 시선을 돌린다.
      const lastStep = !reduced && going && !entered && a.walk > 0.91
      const braking = !reduced && !going && !entered && a.hi >= 0 && a.hi < 0.52
      const o = braking || lastStep ? { ...rest(a.P, clock), sx: 1, sy: 1 } : going ? { ...step(a.P, ((clock + a.t0) * 13) % 8), sx: 1, sy: 1 } : a.hi >= 0 && a.hi < 1 ? hello(a.P, a.hi, clock + a.t0) : { ...rest(a.P, clock + a.t0, reduced), sx: 1, sy: 1 }
      if (lastStep) {
        a.P.act('walk-a')
        o.y = -34 * Math.sin(Math.PI * (a.walk - 0.91) / 0.09)
      } else if (braking) {
        a.P.act(a.hi < 0.31 ? 'walk-a' : 'greet')
        a.P.turn(1 - a.hi / 0.52)
        a.P.joint('body').rotation = 0.065 * (1 - a.hi / 0.52)
      }
      if (!going && a.hi < 0) { // 서 있는 아이들은 나와 있는 아이를 본다
        const c = four.find(f => f.who === chosen)!; if (!pick && entered) { const d = Math.sign(c.x - a.x); a.P.turn(0.7 * d); a.P.joint('head').rotation += 0.05 * d } else if (pick && ended === 0) a.P.face('smile')
      }
      // 첫 말: 말하는 토막에서만 입이 열리고, 한 손을 펴 아이를 부른다. 다른 아이를 누르면 곧바로 그친다
      if (telling?.who === a.who && !going) {
        const now = telling.now(), on = telling.talk.some(([x, y]) => now >= x && now < y); said += ((on ? 1 : 0) - said) * 0.18
        a.P.mouth(on && Math.sin(now * 15) > -0.15 ? 'mouthOpen' : 'mouthSmile')
        if (!reduced) { a.P.joint('head').rotation += 0.035 * said * Math.sin(now * 5.2); if (a.hi < 0) { a.P.openHand('r', true); a.P.joint('arm-upper-r').rotation = -(a.P.stage() === 1 ? 0.95 : 1.1) * said } }
      }
      if (ended > 0 && (pick || a === old[old.length - 1])) { const s = pick ? 'l' : 'r', d = pick ? 1 : -1; a.P.front(`arm-upper-${s}`, true); a.P.openHand(s, true); a.P.joint(`arm-upper-${s}`).rotation = d * (a.P.stage() === 1 ? 1.75 : 2) * Math.min(1, ended * 2); a.P.face('happy') } // 손을 맞잡는다
      const e = a.out * a.out * (3 - 2 * a.out), z = 1 + 0.12 * e, x = a.at
      // 그림자는 갑판을 따라가고 몸만 떠오른다. 출발과 돌아올 때 한쪽 무릎을 든다.
      const hop = reduced ? 0 : Math.sin(Math.PI * e)
      if (hop > 0.16 && !going) a.P.act('walk-a')
      const arriving = !entered && a.hi >= 0
      a.P.view.position.set(arriving ? 0 : o.x * k, (arriving ? 0 : o.y * k) - 70 * hop); a.P.view.scale.set(arriving ? k : k * o.sx, arriving ? k : k * o.sy); a.box.position.set(x, ground(a) + (FRONT - ground(a)) * e); a.box.scale.set(z); a.box.zIndex = a.box.y + (pick ? 1 : 0); const lift = Math.min(1, Math.max(0, hop - o.y / 400)); a.shade.scale.set(1 - 0.35 * lift); a.shade.alpha = 1 - 0.5 * lift
      a.P.view.alpha = 1
    }
  }
  const greet = (a: Actor, s = 0.9) => { if (reduced) { a.hi = -1; return Promise.resolve() } a.hi = 0; return tw.run(s, k => { a.hi = k >= 1 ? -1 : k }, EASE.linear) }
  const walk = (a: Actor, x: number, s: number, late = 0) => { const x0 = a.at; if (reduced) { a.at = x; a.walk = 1; return Promise.resolve() } return tw.run(s, k => { a.walk = k <= 0 ? 0.001 : k; a.at = x0 + (x - x0) * k }, EASE.linear, late) }
  const relayout = (w: number, h: number) => { const f = fitStage(w, h); world.scale.set(f.scale); world.position.set(f.x, f.y); const y = f.y + 470 * f.scale; let z = Math.max(w / 1500, h / 900, f.scale); if (y - 558 * z > 0) z = y / 558; if (y + 342 * z < h) z = Math.max(z, (h - y) / 342); for (const s of [sky, field]) { s.scale.set(z); s.position.set(w / 2, y) } place?.resize?.(w, h); haze.scale.set(w / 10, h / 10); print(w, h); input.onFit(f) }
  for (const a of all) a.at = a.from; const s0 = size(); relayout(s0.w, s0.h); draw()
  return {
    urls: [SKY, FIELD, ...(place?.urls ?? [])], ambient: reduced ? [] : ['breath'], probe: () => ({ ambientScale: ambientScale(false, reduced), particles: 0 }), resize: relayout, shed: f => place?.shed?.(f), destroy() { tw.clear(); shot?.t.destroy(true); place?.destroy?.() },
    hits: four.map(a => ({ who: a.who, box: { x: a.x - 105, y: GROUND - 370, w: 210, h: 430 } })),
    tick(dt) { clock += dt; tw.advance(dt); deck?.look(0.5 * Math.sin(clock * 0.2)); deck?.tick(clock); draw() },
    async enter(sound) {
      sound('swish')
      const lead = old.map((a, i) => walk(a, a.x, 0.62, 0.08 * (old.length - 1 - i)).then(() => greet(a, 0.8)))
      const come = four.map((a, i) => { const late = 0.36 * (next.length - 1 - i); return walk(a, a.x, 1.05, late).then(() => { sound('tap'); return greet(a, 0.36) }) })
      await Promise.all([...lead, ...come]); entered = true; void tw.run(0.46, k => { four[0].out = k }, EASE.linear)
    },
    choose(w, sound) { if (ended || w === chosen) { const a = four.find(f => f.who === w); if (a && a.hi < 0 && !ended) { sound('tap'); void greet(a) } return } const was = four.find(f => f.who === chosen)!, a = four.find(f => f.who === w)!; chosen = w; sound('lift'); void tw.run(0.46, k => { was.out = Math.min(was.out, 1 - k); a.out = Math.max(a.out, k) }, EASE.linear); void greet(a) },
    async done(sound) {
      const own = artSheet(chosen); if (own && typeof Image !== 'undefined') new Image().src = own // 고른 아이의 온 벌을 받아 두기 시작한다
      const a = four.find(f => f.who === chosen)!, lead = old[old.length - 1], to = lead ? lead.at + 214 : 640; entered = true; sound('finish'); if (Math.abs(a.at - to) > 6) await walk(a, to, reduced ? 0 : 0.4 + Math.abs(a.at - to) / 980); a.walk = 1 // 처음 만날 때는 앞선 아이가 없다: 가운데로 나와 아이에게 손을 흔든다
      for (const f of four) if (f !== a) void greet(f, 0.9); await tw.run(0.9, k => { ended = Math.max(0.001, k) }, EASE.linear)
    },
    skip() { tw.finish() },
    tell(t) { telling = t ? { who: chosen, ...t } : null; if (!t) said = 0 },
  }
}
