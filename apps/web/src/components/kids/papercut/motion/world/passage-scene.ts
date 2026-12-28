// apps/web/src/components/kids/papercut/motion/world/passage-scene.ts
// 섬에서 섬으로 — 한 바다를 한 카메라로 잇는 세 장면.
//   leave  섬을 다 마친 날: 핍이 섬에 손을 흔들고 배를 띄운다. 카메라가 배를 따라가면 구름 속에 다음 섬이 비친다(아직 열리지 않았다 — 구름은 숨만 쉰다).
//   arrive 다음 섬의 첫 수업을 여는 날: 같은 자리에서 이어진다. 구름이 숨을 들이쉬었다 갈라지고 섬이 솟는다.
//   sea    섬 6 을 마친 날: 열린 바다. 해가 기울고 등대에 불이 들어와, 빛이 지나는 자리마다 책 섬이 솟는다.
// 앞의 움직임이 뒤의 움직임을 부른다: 노를 젓는 만큼 배가 가고, 배가 가는 만큼 카메라가 따르고, 빛이 닿아야 책 섬이 뜬다.
// 섬 · 구름 · 배 · 바다 · 책 언덕은 지도와 같은 원화다. 여기서 그리는 것은 빛과 물결 고리뿐이다.
import type { Container, Graphics, Sprite, Texture } from 'pixi.js'
import { BODY_RIG, makeBodyKit } from '../body/parts'
import { fitStage } from '../castle/gate-scene'
import { SequencePlayer, type PartSpec, type Sequence, type Step } from '../castle/sequence'
import { EASE, Tweens } from '../castle/tweens'
import { ambientScale, seeded, Spring, type Feature } from '../core'
import { isCut } from '../cuts'
import type { ShellHandle, ShellHooks, ShellIO } from '../MomentShell'
import type { SceneContext } from '../PixiStage'
import { GEAR_ATLAS, KEEPSAKE_SIZE, looseKeepsake } from '../grow/gear'
import { castSheet } from '../grow/cast'
import { groupAt, growthNow, KEEPSAKES, leadOf, wornKeepsakes, type Keepsake } from '../grow/growth'
import { seatOf } from '../grow/stages'
import { friendRig, type FriendInput } from '../rig/friend-rig'
import { moveArm, moveReach } from '../grow/stances'
import { PIP_AT, pipRig } from '../rig/pip-rig'
import { airNow, fallOf, gradeOf, isDark, ISLE6_LIGHTS, orbOf, soften, worldTier } from './air'
import { CLOUDS } from './island-scene'
import { seaArt } from './sea-art'
import sequences from './passage-sequences.json'

export type PassageKind = 'leave' | 'arrive' | 'sea'
export type PassageAssets = { bg: string; waves: readonly [string, string]; clouds: readonly [string, string, string]; boat: string; pip: string; mound: string; /** 핍이 흔드는 깃발(지도의 깃발) */ flag: string }
/** 섬을 마친 날 그 섬의 친구가 던져 주는 것(PLAY_MASTER_DESIGN §11 층 1). 관절 친구가 없는 섬 1 은 나팔새 그림 한 장 */
export type Gift = { island: number; giver: FriendInput | { still: string } }
export const PASSAGE_SEQUENCES = sequences as Record<keyof typeof sequences, Sequence>
export const PASSAGE_CATALOG: Record<string, PartSpec> = {
  pip: { moves: ['wave', 'point', 'cheer'], uses: ['learn', 'story', 'growth'] },
  boat: { moves: ['cast', 'near'], uses: ['transition', 'story', 'growth'] },
  clouds: { moves: ['breathe', 'gather', 'part'], uses: ['transition', 'story', 'growth'] },
  isle: { moves: ['rise', 'land'], uses: ['growth'] },
  friend: { moves: ['give'], uses: ['growth', 'story'] },
  light: { moves: ['dusk', 'on', 'sweep'], uses: ['growth', 'story', 'event'] },
}
/** 세계 좌표(카메라 0 이면 장면 좌표와 같다). 떠나는 섬 · 다음 섬 · 배가 서는 두 자리 */
export const PLACE = { from: { x: 350, y: 622, w: 600 }, to: { x: 1500, y: 604, w: 560 }, dock: 756, rest: 1010, y: 694 } as const
/** 카메라: 떠날 때는 섬에서 배로, 닿을 때는 떠난 그 자리에서 조금 더 */
export const CAMERA = { home: 0, away: 640, near: 716 } as const
/** 책 섬이 솟는 자리(세계 좌표)와 크기. 뒤에 있을수록 작고 옅다 */
export const MOUNDS = [{ x: 1190, y: 610, w: 128, far: true }, { x: 1828, y: 616, w: 142, far: true }, { x: 1800, y: 762, w: 250, far: false }] as const
/** 등대 불의 자리 = 열린 바다 그림의 (0.505, 0.168) */
const LAMP = { u: 0.505, v: 0.168 } as const
/** 숨 쉴 때 덩이마다 벌어지는 만큼: 위쪽 구름만 비켜 다음 섬의 꼭대기가 비친다 */
const GAP = [150, 270, 16, 120, 290, 14, 14, 14] as const
const lerp = (a: number, b: number, k: number) => a + (b - a) * k, clamp = (k: number) => Math.min(1, Math.max(0, k)), hump = (k: number) => Math.sin(Math.PI * clamp(k))
/** 배가 한 번 뒤로 물렀다가 나아가 부드럽게 선다(0→1) */
export const castOff = (t: number) => { const back = -0.035 * Math.sin(Math.PI * clamp(t / 0.2)); return t < 0.14 ? back : back + EASE.inOut(clamp((t - 0.14) / 0.86)) }

/** 빛 그림 두 장은 코드로 한 번만 만든다: 부드러운 빛줄기와 번지는 불빛 */
function lightArt(PIXI: SceneContext['PIXI']) {
  const make = (w: number, h: number, paint: (c: CanvasRenderingContext2D) => void) => { const el = document.createElement('canvas'); el.width = w; el.height = h; const c = el.getContext('2d'); if (c) paint(c); return new PIXI.Texture({ source: new PIXI.CanvasSource({ resource: el }) }) }
  const beam = make(512, 256, c => { const g = c.createLinearGradient(0, 0, 512, 0); g.addColorStop(0, 'rgba(255,222,140,.62)'); g.addColorStop(0.3, 'rgba(255,214,128,.42)'); g.addColorStop(1, 'rgba(255,206,120,0)'); c.fillStyle = g; c.filter = 'blur(7px)'; c.beginPath(); c.moveTo(0, 119); c.lineTo(512, 14); c.lineTo(512, 242); c.lineTo(0, 137); c.fill(); c.filter = 'blur(3px)'; c.globalAlpha = 0.55; c.beginPath(); c.moveTo(0, 124); c.lineTo(512, 84); c.lineTo(512, 172); c.lineTo(0, 132); c.fill() })
  const glow = make(256, 256, c => { const g = c.createRadialGradient(128, 128, 2, 128, 128, 126); g.addColorStop(0, 'rgba(255,236,176,.85)'); g.addColorStop(0.16, 'rgba(255,214,132,.5)'); g.addColorStop(0.5, 'rgba(255,192,104,.16)'); g.addColorStop(1, 'rgba(255,214,130,0)'); c.fillStyle = g; c.fillRect(0, 0, 256, 256) })
  const rays = make(512, 512, c => { c.translate(256, 256); c.filter = 'blur(5px)'; for (let i = 0; i < 16; i++) { const g = c.createRadialGradient(0, 0, 60, 0, 0, 250); g.addColorStop(0, 'rgba(255,248,214,.85)'); g.addColorStop(1, 'rgba(255,244,200,0)'); c.fillStyle = g; c.beginPath(); c.moveTo(0, 0); const a = (i / 16) * 2 * Math.PI, w = i % 2 ? 0.075 : 0.13; c.arc(0, 0, 250, a - w, a + w); c.fill() } })
  return { beam, glow, rays, destroy: () => { for (const t of [beam, glow, rays]) t.destroy(true) } }
}

/** 단계 2 · 3 의 깊이: 먼 섬 띠는 천천히, 앞의 바위는 빨리 지나간다 */
export const LANES = { far: 0.34, near: 1.62 } as const

export async function buildPassageScene(ctx: SceneContext, io: ShellIO, input: { assets: PassageAssets; kind: PassageKind; from?: string; to: string; /** 떠난 장면에 바로 이어질 때: 배가 이미 그 자리에 있다 */ berthed?: boolean; gift?: Gift }): Promise<ShellHandle> {
  const { PIXI, root, size, reduced } = ctx, A0 = input.assets, tier = worldTier(), more = seaArt(A0.bg, tier), A = { ...A0, bg: more.bg ?? A0.bg, waves: more.waves ?? A0.waves }, air = airNow(), kind = input.kind, urls = [...more.extra, A.bg, ...A.waves, ...A.clouds, A.boat, A.pip, A.flag, input.to, ...(kind === 'leave' && input.from ? [input.from] : []), ...(kind === 'sea' ? [A.mound] : []), ...(input.gift ? ['still' in input.gift.giver ? input.gift.giver.still : input.gift.giver.atlas] : [])]
  // 이 섬을 떠나는 것은 이 섬을 함께 걸은 주인공이다(진도는 이미 다음으로 넘어가 있다). 셋째 · 다섯째 섬이면 짧게 떠나고, 다음 무리를 만나는 장면(cast/meet-scene)이 잇는다
  const who = leadOf({ ...growthNow(), ...(input.gift ? { islandsDone: input.gift.island - 1 } : {}) }), meets = !!input.gift && groupAt(input.gift.island) !== groupAt(input.gift.island - 1)
  await PIXI.Assets.load([...urls, ...(input.gift ? [GEAR_ATLAS] : []), ...(who === 'pip' ? [] : [castSheet(who)])])
  const tex = (u: string) => PIXI.Assets.get<Texture>(u), tw = new Tweens(reduced), rnd = seeded(23), art = lightArt(PIXI)
  // ── 층: 하늘바다 · 먼 물 · 섬 · 구름 · 물결 · 배 · 앞 물결. 카메라는 층마다 다르게 민다(깊이) ──
  const bg = new PIXI.Sprite(tex(A.bg)); bg.anchor.set(0.5, 400 / 900)
  const world = new PIXI.Container(), layer = () => { const c = new PIXI.Container(); world.addChild(c); return c }
  const shine = layer(), back = layer(), isles = layer(), sky = layer(), mid = layer(), shipLane = layer(), front = layer(), tint = layer(), light = layer(), fx = layer()
  // 단계 2: 앞 · 가운데 · 뒤가 다른 빠르기로 지나간다. 단계 3: 때와 날씨가 이어진 채 간다
  const strip = (u: string | undefined, y: number, k: number) => { if (!u) return null; const x = tex(u), t = new PIXI.TilingSprite({ texture: x, width: 7200, height: x.height * k }); t.tileScale.set(k); t.position.set(-2300, y); return t }
  const farLane = new PIXI.Container(), nearLane = new PIXI.Container(), farIsles = strip(more.far, 402 - 170 * 0.86, 0.86), rocks = strip(more.near, 616, 1); if (farIsles) { farIsles.alpha = 0.9; farIsles.tilePosition.x = 90; farLane.addChild(farIsles) }
  if (rocks) { rocks.tilePosition.x = 240; const last = new PIXI.TilingSprite({ texture: tex(A.waves[1]), width: 7200, height: 146 }); last.position.set(-2300, 838); last.tilePosition.set(60, -1); nearLane.addChild(rocks, last, new PIXI.Graphics().rect(-2300, 980, 7200, 1600).fill(0x127078)) }
  const orb = tier === 3 && kind !== 'sea' && more.light ? orbOf(PIXI, tex(more.light), air, { x: 900, y: 150, w: 2200, h: 300 }) : null; if (orb) farLane.addChildAt(orb.view, 0)
  world.addChildAt(farLane, 0); world.addChildAt(nearLane, world.getChildIndex(tint))
  if (tier === 3 && kind !== 'sea') { const g = gradeOf(air); bg.tint = mid.tint = front.tint = nearLane.tint = g; sky.tint = soften(g, 0.72); isles.tint = soften(g, 0.5); shipLane.tint = soften(g, 0.28); if (farIsles) farIsles.tint = g }
  const fall = tier === 3 ? fallOf(ctx, reduced ? 'clear' : air.weather) : null
  root.addChild(bg, world); if (fall) root.addChild(fall.view)
  const DEPTH: [Container, number][] = [[shine, 0.9], [back, 0.94], [isles, 1], [sky, 1.06], [mid, 1.02], [shipLane, 1.1], [front, 1.22], [light, 1], [fx, 1.1], [farLane, LANES.far], [nearLane, LANES.near]]

  // ── 섬 ──
  const stand = (url: string, at: { x: number; y: number; w: number }) => { const s = new PIXI.Sprite(tex(url)); s.anchor.set(0.5, 0.965); const u = at.w / s.texture.width; s.scale.set(u); s.position.set(at.x, at.y); const shade = new PIXI.Graphics().ellipse(at.x, at.y - 26, at.w * 0.47, 34).fill({ color: 0x0f5f5f, alpha: 0.32 }); isles.addChild(shade, s); return { s, u, shade } }
  const old = kind === 'leave' && input.from ? stand(input.from, PLACE.from) : null, next = stand(input.to, PLACE.to)
  const homes = tier === 3 && kind !== 'sea' && more.light && isDark(air.time) && input.to.endsWith('map-island-6.webp') ? ISLE6_LIGHTS.filter((_, i) => !isCut('glow') || i % 3 === 0).map(([u, v, k]) => { const s = new PIXI.Sprite(tex(more.light!)), W0 = next.s.texture.width * next.u, H0 = next.s.texture.height * next.u; s.anchor.set(0.5); s.blendMode = 'add'; s.tint = 0xffbf5c; s.scale.set((150 * k) / s.texture.width); s.position.set(PLACE.to.x + (u - 0.5) * W0, PLACE.to.y + (v - 0.965) * H0); s.alpha = 0; isles.addChild(s); return s }) : []
  /** 솟음: 0 = 물에 반쯤 · 1 = 다 섬. 눌림은 스프링이 맡아 내려앉고 나서도 조금 출렁인다 */
  let up = 0
  const squash = new Spring(0, { stiffness: 170, damping: 11 })
  // ── 빛살(섬 뒤) ──
  const rays = new PIXI.Sprite(art.rays); rays.anchor.set(0.5); rays.position.set(PLACE.to.x, PLACE.to.y - 270); rays.scale.set(2.5); rays.alpha = 0; rays.blendMode = 'add'; const above = new PIXI.Graphics().rect(-2000, -2200, 7000, 2596).fill(0xffffff); rays.mask = above; shine.addChild(rays, above)

  // ── 구름: 다음 섬을 덮은 여덟 덩이. 지도와 같은 자리 ──
  const puffs = CLOUDS.map((c, i) => { const s = new PIXI.Sprite(tex(A.clouds[c.art])); s.anchor.set(0.5); const u = c.w / s.texture.width; s.position.set(c.x + PLACE.to.x - 800, c.y); sky.addChild(s); return { s, c, u, x: s.x, y: s.y, i, late: (i % 4) * 0.09 } })
  let gather = 0, part = 0, breathe = 0

  // ── 물결 ──
  const waves = A.waves.map((u, i) => { const t = new PIXI.TilingSprite({ texture: tex(u), width: 6400, height: 148 }); t.tilePosition.y = -1; t.position.set(-1900, [612, 716][i]); (i ? front : mid).addChild(t); return t })
  front.addChild(new PIXI.Graphics().rect(-1900, 858, 6400, 1600).fill(0x1a7675))
  /** 그 자리의 물 높이. 배도 책 섬도 같은 물을 탄다 */
  let calm = 1, clock = 0
  const swell = (x: number) => (6 * Math.sin(clock * 1.35 + x * 0.006) + 2.6 * Math.sin(clock * 2.3 + x * 0.013)) * calm

  // ── 배와 핍 ──
  const boat = new PIXI.Container(), tilt = new PIXI.Container(), hull = new PIXI.Sprite(tex(A.boat)); hull.anchor.set(0.5, 0.86); const bu = 330 / hull.texture.width; hull.scale.set(bu)
  const kit = makeBodyKit(PIXI, tex(A.pip)), pip = pipRig(PIXI, BODY_RIG, kit.sprite, 236, who, true), seat = { x: -74, y: -40 }; pip.view.position.set(seat.x, seat.y)
  /** 다리가 길어진 만큼 배 안으로 깊이 선다 */
  const sink = () => (seatOf(pip.stage()) - seatOf(1)) * (236 / BODY_RIG.height) * 0.6
  // 손에 든 깃발. 팔의 끝을 따라가고, 팔보다 한 박자 늦게 휜다
  const flag = new PIXI.Container(), cloth = new PIXI.Sprite(tex(A.flag)); { const t = cloth.texture; cloth.texture = new PIXI.Texture({ source: t.source, frame: new PIXI.Rectangle(t.frame.x, t.frame.y, t.frame.width, t.frame.height * 0.78) }); cloth.anchor.set(0.2, 0.98); cloth.scale.set(-128 / cloth.texture.height, 128 / cloth.texture.height); flag.addChild(cloth); flag.visible = false }
  const lipArt = new PIXI.Sprite(tex(A.boat)); lipArt.anchor.copyFrom(hull.anchor); lipArt.scale.copyFrom(hull.scale)
  const lip = new PIXI.Graphics().poly([-165, -145, -104, -101, -24, -68, 0, -64, 29, -70, 108, -103, 165, -139, 165, 66, -165, 66]).fill(0xffffff); lipArt.mask = lip
  // ── 건네받기: 섬 기슭의 친구가 던지고, 물건이 크게 한 바퀴 돌아 핍에게 와서 제자리에 붙는다. 손 흔드는 동안 일어나 시간이 늘지 않는다 ──
  const gift = input.gift, item: Keepsake | null = gift ? KEEPSAKES[gift.island - 1] ?? null : null, giverAt = { x: PLACE.from.x + 168, y: PLACE.from.y - 62 }
  const pal = gift && !('still' in gift.giver) ? friendRig(PIXI, gift.giver.name, tex(gift.giver.atlas), 176) : null, bird = gift && 'still' in gift.giver ? new PIXI.Sprite(tex(gift.giver.still)) : null, giver = pal?.view ?? bird
  if (bird) { bird.anchor.set(0.5, 0.97); bird.scale.set(150 / bird.texture.height) }
  if (giver) { isles.addChild(new PIXI.Graphics().ellipse(giverAt.x, giverAt.y, 44, 8).fill({ color: 0x1f4a1c, alpha: 0.3 }), giver); giver.position.set(giverAt.x, giverAt.y) }
  const thrown = item ? looseKeepsake(PIXI, tex(GEAR_ATLAS), item) : null; if (thrown) { thrown.visible = false; fx.addChild(thrown) }
  if (gift && item) { pip.worn.wear(wornKeepsakes(gift.island)); pip.worn.grow(item, 0) }
  let toss = -1, wind = 0, glad = 0, on = 0
  tilt.addChild(hull, pip.view, flag, lipArt, lip); boat.addChild(tilt)
  const under = new PIXI.Graphics().ellipse(0, 6, 138, 15).fill({ color: 0x0c4f52, alpha: 0.35 }); shipLane.addChild(under, boat)
  let at: number = kind === 'leave' ? PLACE.dock : input.berthed ? PLACE.rest : PLACE.rest - 700, was: number = at
  const lantern = tier === 3 && more.light && isDark(air.time) ? new PIXI.Sprite(tex(more.light)) : null; if (lantern) { lantern.anchor.set(0.5); lantern.blendMode = 'add'; lantern.tint = 0xffc061; lantern.scale.set(420 / lantern.texture.width); light.addChild(lantern) }
  const lean = new Spring(0, { stiffness: 60, damping: 7 })

  // ── 책 섬 · 등대 불빛 ──
  const mounds = kind === 'sea' ? MOUNDS.map((m, i) => { const s = new PIXI.Sprite(tex(A.mound)); s.anchor.set(0.5, 0.94); const u = m.w / s.texture.width; s.scale.set(u); s.position.set(m.x, m.y); s.visible = false; (m.far ? back : shipLane).addChild(s); const warm = new PIXI.Sprite(art.glow); warm.anchor.set(0.5); warm.blendMode = 'add'; warm.alpha = 0; light.addChild(warm); return { s, m, u, i, k: -1, lit: 0, warm } }) : []
  const lamp = { x: PLACE.to.x + (LAMP.u - 0.5) * PLACE.to.w, y: PLACE.to.y + (LAMP.v - 0.965) * next.s.texture.height * next.u }
  const dusk = new PIXI.Graphics().rect(-3000, -2000, 8000, 5000).fill(0x4a5cb4); dusk.alpha = 0; dusk.blendMode = 'multiply'; tint.addChild(dusk)
  const beams = kind === 'sea' ? [0, Math.PI].map(turn => { const b = new PIXI.Sprite(art.beam); b.anchor.set(0, 0.5); b.position.set(lamp.x, lamp.y); b.blendMode = 'add'; b.alpha = 0; light.addChild(b); return { b, turn } }) : []
  const halo = new PIXI.Sprite(art.glow); halo.anchor.set(0.5); halo.position.set(lamp.x, lamp.y); halo.blendMode = 'add'; halo.alpha = 0; light.addChild(halo)
  let night = 0, lit = 0, sweep = 0
  /** 불빛의 방향: 왼쪽 물 위에서 섬 앞을 지나 오른쪽 물 위로 */
  const angle = () => (sweep <= 0 ? Math.PI * 0.86 : sweep < 1 ? lerp(Math.PI * 0.86, Math.PI * 0.1, EASE.inOut(sweep)) : Math.PI * 0.1 + 0.05 * Math.sin((clock - swept) * 0.9) * calm)
  let swept = 0

  // ── 물보라 · 물결 고리 · 물살 ──
  const off = new Set<Feature>(), bits: { s: Sprite; vx: number; vy: number; g: number; life: number; max: number; grow: number; a: number; spin?: number }[] = [], rings: { g: Graphics; k: number; w: number }[] = []
  const spray = (x: number, y: number, n: number, wide: number, high: number) => { if (reduced || off.has('particles')) return; for (let i = 0; i < n; i++) { const s = new PIXI.Sprite(tex(A.clouds[i % 3])); s.anchor.set(0.5); s.scale.set(0.035 + rnd() * 0.07); s.position.set(x + (rnd() - 0.5) * wide, y); const d = (s.x - x) / Math.max(1, wide / 2); fx.addChild(s); bits.push({ s, vx: d * (90 + 120 * rnd()), vy: -high * (0.45 + 0.75 * rnd()), g: 760, life: 0, max: 0.75 + 0.5 * rnd(), grow: 0, a: 1 }) } }
  const wake = (x: number, y: number, v: number) => { if (reduced || off.has('particles')) return; const s = new PIXI.Sprite(tex(A.clouds[1])); s.anchor.set(0.5); s.scale.set(0.045, 0.03); s.position.set(x, y); shipLane.addChildAt(s, 0); bits.push({ s, vx: -v * 0.16, vy: 0, g: 0, life: 0, max: 1, grow: 0.07, a: 0.55 }) }
  const ring = (x: number, y: number, w: number) => { const g = new PIXI.Graphics(); g.position.set(x, y); mid.addChild(g); rings.push({ g, k: 0, w }) }

  // ── 핍의 몸짓 ──
  let waving = 0, pointing = 0, joy = 0, jump = 0, squashPip = 0, leapBy = 46
  const act = () => {
    pip.reset(); const J = (n: string) => pip.joint(n), breath = Math.sin(clock * 2.3) * calm, flap = Math.sin(clock * 9.5) * (reduced ? 0 : 1)
    J('body').rotation -= lean.value * 0.25; J('head').rotation = 0.02 * breath - lean.value * 0.35; J('tail').rotation = 0.1 * breath + 0.2 * joy * flap - lean.value
    for (const [i, g] of ['1', '2', '3'].entries()) { J(`gill-l${g}`).rotation = 0.05 * Math.sin(clock * 2.6 + i) * calm - lean.value * 0.5; J(`gill-r${g}`).rotation = -0.05 * Math.sin(clock * 2.6 + i) * calm - lean.value * 0.5 }
    if (waving > 0) { pip.front('arm-upper-l', true); J('arm-upper-l').rotation = 1.12 * waving + 0.08 * waving * Math.sin(clock * 8.4 - 0.7) * (reduced ? 0 : 1); J('arm-lower-l').rotation = waving * (0.55 + 0.46 * Math.sin(clock * 8.4) * (reduced ? 0 : 1)); J('head').rotation -= 0.1 * waving; pip.eyes(true, -9 * waving, -3 * waving); if (waving > 0.4) pip.mouth('mouthOpen') }
    if (pointing > 0) { pip.front('arm-upper-r', true); J('arm-upper-r').rotation = -1.42 * pointing; pip.openHand('r', false); J('arm-lower-r').rotation = -0.12 * pointing + 0.05 * breath; J('head').rotation += 0.09 * pointing; pip.eyes(true, 10 * pointing, -5 * pointing, 1 + 0.1 * pointing) }
    if (joy > 0 && pip.stage() > 1) { // 깃발은 왼손에. 둘째는 앞을 가리키며 알려 주고, 셋째는 가슴에 손을 얹고 떠나온 이야기를 기억한다
      const three = pip.stage() === 3; for (const s of ['l', 'r'] as const) pip.front(`arm-upper-${s}`, true)
      moveArm(pip, 'l', three ? 1.5 : 1.35, 0.4 + (three ? 0.12 : 0.26) * flap, joy)
      if (three) { moveReach(pip, 'r', 1010, 1176, joy, -1); pip.hand('r', joy > 0.5 ? 'soft' : null); J('head').rotation += 0.05 * joy; if (joy > 0.4) pip.face('proud') } else { moveArm(pip, 'r', -1.36, -0.1, joy); pip.hand('r', joy > 0.5 ? 'point' : null); if (joy > 0.4) pip.face('happy') }
    } else if (joy > 0) { for (const [s, d] of [['l', 1], ['r', -1]] as const) { pip.front(`arm-upper-${s}`, true); pip.openHand(s, s === 'r' && joy > 0.5); J(`arm-upper-${s}`).rotation = d * 1.3 * joy; J(`arm-lower-${s}`).rotation = d * joy * (0.42 + 0.3 * flap) } if (joy > 0.4) pip.mouth('mouthOpen') }
    const held = Math.max(waving, joy); flag.visible = held > 0.05
    if (flag.visible) { const h = pip.at(tilt, 'arm-lower-l', PIP_AT.hand.l[0], PIP_AT.hand.l[1]), drag = waving > joy ? Math.sin(clock * 8.4 - 0.9) : Math.sin(clock * 9.5 - 0.9); flag.position.set(h.x, h.y); flag.scale.set(EASE.back(clamp(held * 1.1))); flag.rotation = -0.34 + (reduced ? 0 : 0.34 * drag * held); cloth.skew.y = reduced ? 0 : 0.16 * Math.sin(clock * 11 - 1.6) }
    // 날아오는 것을 눈으로 좇고 두 팔을 벌려 받는다
    const reach = toss >= 0 && toss < 1 ? EASE.inOut(clamp(toss * 2.2)) : on && squashPip > 0 ? squashPip : 0
    if (reach > 0 && !reduced) { for (const [s, d] of [['l', 1], ['r', -1]] as const) { pip.front(`arm-upper-${s}`, true); pip.openHand(s, true); J(`arm-upper-${s}`).rotation = d * 1.05 * reach; J(`arm-lower-${s}`).rotation = d * 0.7 * reach } const u = clamp(toss); pip.eyes(true, -12 * (1 - u) * reach, (-14 * hump(u) - 4) * reach, 1.08); J('head').rotation -= 0.12 * (1 - u) * reach; pip.mouth('mouthOpen') }
    pip.view.position.set(seat.x, seat.y + sink() - leapBy * [1, 0.7, 0.36][pip.stage() - 1] * hump(jump)); pip.view.scale.set((236 / BODY_RIG.height) * (1 - 0.05 * hump(jump * 2)), (236 / BODY_RIG.height) * (1 + 0.07 * hump(jump)) * (1 - 0.09 * hump(squashPip)))
  }

  // ── 카메라 ──
  let view: number = kind === 'leave' ? CAMERA.home : CAMERA.away, push = 0, fit = fitStage(size().w, size().h), W = size().w, H = size().h
  const shoot = () => {
    const far = 1 + 0.07 * push, z = far, sway = 5 * Math.sin(clock * 0.45) * calm, deep = off.has('parallax') ? 0 : 1, X = 720 * (1 - far), Y = 560 * (1 - far)
    world.scale.set(fit.scale * z); world.position.set(fit.x + X * fit.scale, fit.y + Y * fit.scale)
    for (const [c, d] of DEPTH) { const slack = (d - 1) * deep; c.x = -(view + sway) * (1 + slack) + slack * CAMERA.away }
    const hy = fit.y + (Y + 400 * z) * fit.scale, s = Math.max(W / 1360, hy / 400, (H - hy) / 500, fit.scale) * far; bg.scale.set(s); bg.position.set(W / 2 - clamp((view - CAMERA.home) / 900) * 34 * fit.scale, hy)
  }

  const draw = (dt: number) => {
    squashPip = Math.max(0, squashPip - dt * 3.4)
    // 배: 빠르기만큼 기울고, 물 높이와 기울기를 그대로 탄다
    const v = dt > 0 ? (at - was) / dt : 0; was = at; if (reduced) lean.value = 0; else { lean.target = Math.max(-0.16, Math.min(0.16, v * 0.00042)); lean.step(dt) }
    if (giver) {
      const throwing = wind * (1 - clamp(toss * 5)), back2 = clamp(toss * 5) * (1 - clamp((toss - 0.25) * 3)); pal?.pose(clock, { joy: Math.max(0.9 * back2, glad), nod: throwing, look: 0.8, still: reduced })
      giver.rotation = -0.14 * throwing + 0.1 * back2; giver.position.set(giverAt.x, giverAt.y - 16 * hump(clamp(toss * 3)) - (reduced ? 0 : 12 * glad * Math.abs(Math.sin(clock * 7)))); if (bird) bird.scale.y = (150 / bird.texture.height) * (1 - 0.1 * throwing + 0.05 * back2)
    }
    if (thrown && item && toss >= 0 && on <= 0) {
      const k = EASE.inOut(clamp(toss)), a = { x: giverAt.x + 40, y: giverAt.y - 130 }, z = { x: at + seat.x, y: PLACE.y + seat.y - (item === 'cap' || item === 'pencil' ? 200 : 88) }, fit0 = 156 / KEEPSAKE_SIZE[item], fit1 = 236 / BODY_RIG.height
      thrown.visible = toss < 1; thrown.position.set(lerp(a.x, z.x, k), lerp(a.y, z.y, k) - 190 * hump(clamp(toss))); thrown.scale.set(lerp(fit0, Math.max(fit1, fit0 * 0.7), k) * (0.4 + 0.6 * clamp(toss * 6)) * (1 + 0.12 * hump(clamp(toss)))); thrown.rotation = reduced ? 0 : 2 * Math.PI * k
    }
    boat.position.set(at, PLACE.y + swell(at)); under.position.set(at, PLACE.y + 2 + swell(at) * 0.4); tilt.rotation = (swell(at + 70) - swell(at - 70)) * 0.0052 - lean.value * 0.55
    if (v > 60 && rnd() < dt * v * 0.045) wake(at - 128 + 20 * rnd(), PLACE.y + 8 + 14 * rnd(), v)
    act()
    // 다음 섬
    if (!reduced) squash.step(dt)
    const press = reduced ? 0 : squash.value; next.s.position.set(PLACE.to.x, PLACE.to.y + 74 * (1 - up) + swell(PLACE.to.x) * 0.25); next.s.scale.set(next.u * (0.92 + 0.08 * up) * (1 + 0.5 * press), next.u * (0.92 + 0.08 * up) * (1 - press)); next.shade.alpha = 0.35 + 0.65 * up
    if (old) old.s.y = PLACE.from.y + swell(PLACE.from.x) * 0.2
    homes.forEach((s, i) => { s.alpha = clamp(up * 3 - 2 - i * 0.06) * (0.9 + 0.08 * Math.sin(clock * 2.4 + i)) })
    rays.rotation = clock * 0.05 * (reduced ? 0 : 1)
    // 구름: 숨쉬기 → 들이쉬기(가운데로 모임) → 갈라짐. 덩이마다 조금씩 늦고, 멀리 갈수록 옅다
    for (const p of puffs) {
      const go = clamp((part * 1.36 - p.late) / 1), e = EASE.inOut(go), puff = 0.03 * Math.sin(clock * 1.1 + p.i * 1.7) * calm + 0.05 * breathe * Math.sin(clock * 3 + p.i) - 0.07 * gather, dir = p.c.to
      p.s.position.set(p.x + dir * e * (820 + (p.i % 3) * 110) - (p.x - PLACE.to.x) * 0.12 * gather + 7 * Math.sin(clock * 0.6 + p.i * 1.3) * calm + dir * GAP[p.i] * breathe, p.y - 90 * e + 5 * Math.sin(clock * 0.8 + p.i) * calm + (p.i < 2 ? 26 : -10) * breathe)
      const k = p.u * (1 + puff + 0.22 * e); p.s.scale.set((p.c.flip ? -1 : 1) * k * (1 + 0.12 * hump(go)), k * (1 - 0.08 * hump(go))); p.s.alpha = 1 - clamp((go - 0.72) / 0.28); p.s.rotation = dir * 0.12 * e
    }
    // 등대: 빛이 책 섬의 방향을 지나는 순간 그 섬이 솟는다
    if (kind === 'sea') {
      dusk.alpha = 0.9 * night; const flick = lit < 1 ? lit * (0.72 + 0.28 * Math.sin(lit * 26)) : 1 + 0.04 * Math.sin(clock * 5.2) * calm, a = angle()
      halo.alpha = flick; halo.scale.set(1.15 + 0.35 * flick)
      for (const { b, turn } of beams) { const face = Math.cos(a + turn); b.rotation = Math.atan2(Math.abs(Math.sin(a)) * 0.42 + 0.02, face); b.scale.set(1.45 + 0.5 * Math.abs(face), 1.05 + 0.55 * Math.abs(Math.sin(a))); b.alpha = flick * (turn ? 0 : 0.92) }
      const tip = lamp.x + Math.cos(a) * 520
      for (const m of mounds) {
        if (m.k < 0 && sweep > 0 && tip >= m.m.x - 60) { m.k = 0; m.s.visible = true; if (!reduced) { m.lit = 1; spray(m.m.x + (m.m.far ? 0 : 0), m.m.y - 6, 7, m.m.w * 0.9, 210); ring(m.m.x, m.m.y - 6, m.m.w * 0.8) } sounds?.sound('grow') }
        if (m.k >= 0) { m.k = reduced ? 1 : Math.min(1, m.k + dt / 0.72); const e = EASE.back(m.k), w = hump(clamp(m.k / 0.5)) * 0.12; m.s.position.set(m.m.x, m.m.y + m.m.w * 0.7 * (1 - e) + swell(m.m.x) * 0.7); m.s.scale.set(m.u * (1 - w), m.u * (1 + w)); m.s.rotation = 0.03 * Math.sin(clock * 1.3 + m.i * 2) * calm; m.lit = Math.max(0, m.lit - dt * 0.7); m.warm.position.set(m.s.x + m.s.parent!.x - light.x, m.s.y - m.m.w * 0.28); m.warm.scale.set((m.m.w / 256) * (1.9 + 0.7 * m.lit), (m.m.w / 256) * (1.35 + 0.6 * m.lit)); m.warm.alpha = m.k * (0.5 + 0.5 * m.lit + 0.05 * Math.sin(clock * 2.2 + m.i * 2) * calm) }
      }
    }
    waves.forEach((w, i) => { w.tilePosition.x = (clock * (i ? 17 : -11) + Math.sin(clock * (0.5 + i * 0.2)) * 14) * (reduced ? 0 : 1); w.y = [612, 716][i] + Math.sin(clock * 1.1 + i * 1.9) * 4 * calm })
    for (let i = rings.length - 1; i >= 0; i--) { const r = rings[i]; r.k += dt / 1.3; if (r.k >= 1) { r.g.destroy(); rings.splice(i, 1); continue } r.g.clear(); for (const lag of [0, 0.2]) { const k = clamp(r.k * 1.2 - lag); if (k > 0) r.g.ellipse(0, 0, r.w * (0.5 + 0.55 * EASE.out(k)), 15 + 24 * EASE.out(k)).stroke({ width: 11 * (1 - k) + 1.5, color: 0xd8f5ec, alpha: 0.5 * (1 - k) }) } }
    for (let i = bits.length - 1; i >= 0; i--) { const b = bits[i]; b.life += dt; if (b.life >= b.max) { b.s.destroy(); bits.splice(i, 1); continue } b.vy += b.g * dt; b.s.x += b.vx * dt; b.s.y += b.vy * dt; if (b.spin) b.s.rotation += b.spin * dt; if (b.grow) { b.s.scale.x += b.grow * dt; b.s.scale.y += b.grow * 0.3 * dt } b.s.alpha = b.a * (1 - (b.life / b.max) ** 2) }
    orb?.tick(clock); fall?.tick(clock, W, H); if (lantern) { lantern.position.set(at + 60, PLACE.y - 60 + swell(at)); lantern.alpha = 0.75 + 0.06 * Math.sin(clock * 3.1) }
    shoot()
  }

  let sounds: ShellHooks | null = null, quick = 1
  const over = (instant: boolean, dur: number, on: (k: number) => void, ease = EASE.out) => { if (instant) on(1); else { on(ease(0)); void tw.run(dur * quick, on, ease) } }
  const perform = (s: Step, instant: boolean, hooks: ShellHooks) => {
    if (!instant && s.sound) hooks.sound(s.sound)
    switch (`${s.part}.${s.move}`) {
      case 'friend.give': {
        if (!item) break
        const landed = () => { on = 1; if (thrown) thrown.visible = false; if (!instant && !reduced) { squashPip = 1; spray(at + seat.x, PLACE.y + seat.y - 100, 7, 130, 190); hooks.sound('drop') } }
        if (instant || reduced) { toss = 1; landed(); pip.worn.grow(item, 1); glad = 0; break }
        void tw.run(0.26 * quick, k => { wind = k }, EASE.out).then(() => tw.run(0.78 * Math.max(quick, 0.6), k => { toss = k }, EASE.linear)).then(() => { landed(); void tw.run(0.34, k => { pip.worn.grow(item, k) }, EASE.back); if (quick === 1 && !meets) { leapBy = 104; void tw.run(0.62, k => { jump = k }, EASE.linear).then(() => { leapBy = 46 }) } void tw.run(0.3, k => { glad = k }, EASE.out); return tw.run(0.6, k => { glad = 1 - k }, EASE.inOut, 1.1) })
        break
      }
      case 'pip.wave': over(instant, 0.4, k => { waving = k }, EASE.back); if (instant) waving = 0; else void tw.run(0.35, k => { waving = 1 - k }, EASE.inOut, 1.75); break
      case 'boat.cast': { const a = PLACE.dock, z = PLACE.rest; over(instant, meets ? 1.9 : 2.6, t => { at = lerp(a, z, castOff(t)) }, EASE.linear); over(instant, meets ? 2 : 2.9, k => { view = lerp(CAMERA.home, CAMERA.away, k) }, t => EASE.inOut(clamp((t - 0.1) / 0.9))); if (instant) { was = at; lean.value = 0 } break }
      case 'boat.near': if (input.berthed) break; { const a = PLACE.rest - 700; over(instant, 1.7, k => { at = lerp(a, PLACE.rest, k) }, EASE.out); if (instant) { was = at; lean.value = 0 } break }
      case 'clouds.breathe': if (instant) breathe = 0; else void tw.run(2.1, k => { breathe = EASE.inOut(clamp(k / 0.34)) * (1 - EASE.inOut(clamp((k - 0.62) / 0.38))) }, EASE.linear); break
      case 'pip.point': over(instant, 0.38, k => { pointing = k }, EASE.back); break
      case 'clouds.gather': if (instant) gather = 0; else void tw.run(0.42 * quick, k => { gather = k }, EASE.out); break
      case 'clouds.part': { const g0 = gather; over(instant, 1.5, k => { part = k; gather = g0 * (1 - clamp(k * 5)) }, EASE.linear); over(instant, 1.2, k => { rays.alpha = 0.42 * k * (1 - 0.8 * night) }, EASE.inOut); break }
      case 'isle.rise': over(instant, 0.95, k => { up = k }, EASE.back); break
      case 'isle.land': if (!instant && !reduced) { squash.value = 0.085; squash.target = 0; spray(PLACE.to.x, PLACE.to.y - 10, 20, PLACE.to.w * 0.92, 300); ring(PLACE.to.x, PLACE.to.y - 16, PLACE.to.w * 0.62) } over(instant, 2.2, k => { push = k; if (kind !== 'leave') view = lerp(CAMERA.away, CAMERA.near, k) }, EASE.inOut); break
      case 'light.dusk': over(instant, 1.1, k => { night = k; rays.alpha = 0.42 * (1 - 0.8 * k) }, EASE.inOut); break
      case 'light.on': pointing = 0; over(instant, 0.5, k => { lit = k }, EASE.linear); break
      case 'light.sweep': over(instant, 1.9, k => { if (k >= 1 && sweep < 1) swept = clock; sweep = k }, EASE.linear); break
      case 'pip.cheer': pointing = 0; over(instant, 0.26, k => { joy = k }); if (!instant) void tw.run(0.62, k => { jump = k }, EASE.linear); break
    }
  }
  const relayout = (w: number, h: number) => { W = w; H = h; fit = fitStage(w, h); shoot(); io.onFit(fit) }
  const s0 = size(); relayout(s0.w, s0.h); draw(0)
  let player: SequencePlayer | null = null
  // 비치지 않는 큰 빛 · 어둠은 그리지 않는다(투명해도 화면을 한 번 더 칠한다)
  const unseen: Container[] = [rays, dusk, halo, ...beams.map(o => o.b)]
  return {
    urls, used: () => ['island', 'clouds', 'boat', 'pip', ...(gift ? ['friend'] : []), ...(kind === 'sea' ? ['light'] : [])], ambient: reduced ? [] : ['waves', 'clouds', 'boat', ...(tier > 1 ? ['depth'] : []), ...(tier === 3 ? ['air'] : [])], probe: () => ({ ambientScale: ambientScale(io.listening(), reduced), particles: bits.length + (fall?.count() ?? 0) }),
    shed(f) { off.add(f); if (f === 'particles') fall?.thin() }, resize: relayout, destroy() { tw.clear(); player = null; art.destroy(); fall?.destroy() },
    tick(dt) { clock += dt; calm = ambientScale(io.listening(), reduced); tw.advance(dt); player?.advance(dt); draw(dt); for (const q of unseen) q.visible = q.alpha > 0.004 },
    play(asked, hooks) { const name = meets && asked.startsWith('leave') ? asked.replace('leave', 'leave-meet') : asked; sounds = hooks; quick = name.endsWith('-short') ? 0.42 : 1; if (quick < 1 && kind !== 'leave') { at = was = PLACE.rest } return new Promise<void>(res => { const q = PASSAGE_SEQUENCES[name as keyof typeof sequences]; if (!q) { res(); return } player = new SequencePlayer(q, (s, i) => perform(s, i, hooks), () => { player = null; res() }) }) },
    skip() { if (player) { tw.finish(); player.skip() } },
  }
}
