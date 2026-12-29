// film.ts — 이야기 한 편을 시각 t 하나로 그린다. 앞 프레임을 기억하지 않으므로 어느 순간이든 바로 그릴 수 있고, 같은 t 는 늘 같은 그림이다.
// 카메라 하나가 긴 무대를 옮겨 다닌다. 하늘 · 먼 언덕 · 땅이 다른 빠르기로 흘러 깊이가 생기고, 물건은 떨어져 눌렸다가 선다. 소리 · 글자는 그림에 넣지 않는다.
import * as PIXI from 'pixi.js'
import { BODY_RIG, makeBodyKit } from '../../../apps/web/src/components/kids/papercut/motion/body/parts'
import { EASE } from '../../../apps/web/src/components/kids/papercut/motion/castle/tweens'
import { pipRig, type PipRig } from '../../../apps/web/src/components/kids/papercut/motion/rig/pip-rig'
import { ACTS } from '../../../apps/web/src/components/kids/papercut/motion/thing/puppet-scene'
import { growthNow, leadNow, setGrowth } from '../../../apps/web/src/components/kids/papercut/motion/grow/growth'
import { castSheet, groupOf } from '../../../apps/web/src/components/kids/papercut/motion/grow/cast'
import { FILMS46, LEADS } from './films-isl4-6'
import { FILMS, type Bg, type Item, type Pose, type Shot } from './films'

const W = 1536, H = 1024, GROUND = 872, STEP = 1900, TAU = Math.PI * 2, COLS = 25, ROWS = 21
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v)), lerp = (a: number, b: number, k: number) => a + (b - a) * k, hump = (k: number) => k <= 0 || k >= 1 ? 0 : Math.sin(Math.PI * k), ramp = (t: number, a: number, b: number) => EASE.inOut(clamp((t - a) / (b - a)))
const glide = (k: number) => k < 0.5 ? 16 * k ** 5 : 1 - (-2 * k + 2) ** 5 / 2
/** 0→1 로 튀어 오르며 멎는 용수철(닫힌 식) */ const spring = (s: number, f = 13, d = 6.5) => s <= 0 ? 0 : 1 - Math.exp(-d * s) * Math.cos(f * s)
/** 땅에 닿은 뒤의 눌림: 1 에서 시작해 잦아든다 */ const squash = (s: number) => s <= 0 ? 0 : Math.exp(-6.5 * s) * Math.cos(17 * s)
const noise = (i: number) => { const v = Math.sin(i * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v) }

type Line = { t: string; sec: number; /** 녹음에서 잰 말하는 구간(초, 낭독의 처음부터). 없으면 낭독 전체 */ talk?: readonly (readonly [number, number])[] }
export type Timing = { start: number; speech: number; end: number; words: number[]; /** 입이 움직이는 구간(영상의 초) */ talk: [number, number][] }
const LEAD = 0.72, FIRST = 1.15, TAIL = 0.26, LAST = 1.5
/** 글의 토막 수가 말하는 구간의 수와 같으면 토막마다 제 구간에 놓는다. 문장 부호 → 쉼표까지 차례로 본다 */
const cut = (t: string, n: number): string[] | null => { for (const by of [/(?<=[.!?])\s+/, /(?<=[.!?,])\s+/]) { const l = t.split(by); if (l.length === n) return l } return null }
/** 낱말이 들리는 때. 잰 구간이 있으면 그 안에서, 없으면 낭독 전체에서 글자 수로 나눈다 */
export function wordTimes(l: Line): number[] {
  const share = (ws: string[], from: number, len: number, a = 0, b = 1) => { const all = ws.join('').length + ws.length * 1.5; let sum = 0; return ws.map(w => { const t = from + len * (a + b * sum / all); sum += w.length + 1.5; return t }) }
  if (!l.talk?.length) return share(l.t.split(' '), 0, l.sec, 0.04, 0.84)
  const parts = cut(l.t, l.talk.length); if (parts) return parts.flatMap((p, i) => share(p.split(' '), l.talk![i][0], l.talk![i][1] - l.talk![i][0]))
  const whole = l.talk.reduce((s, [a, b]) => s + b - a, 0); return share(l.t.split(' '), 0, whole).map(v => { for (const [a, b] of l.talk!) { if (v < b - a) return a + v; v -= b - a } return l.talk!.at(-1)![1] })
}
export function timeline(lines: Line[]): Timing[] {
  let at = 0
  return lines.map((l, i) => { const start = at, speech = start + (i ? LEAD : FIRST); at = speech + l.sec + (i === lines.length - 1 ? LAST : TAIL); return { start, speech, end: at, words: wordTimes(l).map(t => speech + t), talk: (l.talk?.length ? l.talk : [[0, at - speech - 0.45] as const]).map(([a, b]) => [speech + a, speech + b] as [number, number]) } })
}

const canvasTexture = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) => { const c = document.createElement('canvas'); c.width = Math.ceil(w); c.height = Math.ceil(h); draw(c.getContext('2d')!); return PIXI.Texture.from(c) }
const softDot = (color: string, inner = 0) => canvasTexture(256, 256, g => { const q = g.createRadialGradient(128, 128, inner, 128, 128, 128); q.addColorStop(0, color); q.addColorStop(1, color.replace(/[\d.]+\)$/, '0)')); g.fillStyle = q; g.fillRect(0, 0, 256, 256) })

export async function buildFilm(app: PIXI.Application, id: string, lines: Line[], base: string) {
  const lead = LEADS[id]; if (lead) setGrowth({ islandsDone: +id[1] - 1, levelsDone: (+id[1] - 1) * 5, picks: { [groupOf(lead)]: lead } }); void growthNow
  const shots = FILMS[id] ?? FILMS46[id], time = timeline(lines); if (shots.length !== lines.length) throw new Error(`${id}: 장면 ${shots.length} · 문장 ${lines.length}`)
  const meta = await (await fetch(`${base}/meta.json`)).json() as Record<string, { size: number[]; eyes?: number[][] }>, arts = [...new Set(shots.flatMap(s => s.items.map(i => i.art)))], tex: Record<string, PIXI.Texture> = {}
  await Promise.all([...arts, ...(shots.some(s => s.rain) ? ['drop1', 'drop2', 'drop3'] : []), 'sky-day', 'sky-night', 'room', 'hills-day', 'hills-night', 'sea'].map(async n => { tex[n] = await PIXI.Assets.load(`${base}/${n}.webp`) }))
  const WORLD = '/kids/papercut/world', isles = [...new Set(shots.map(s => s.bg))].filter(b => /^(isle|night6|room\d)/.test(b)); for (const n of isles.flatMap(b => (b.startsWith('room') ? [b] : [`ground${b.slice(-1)}-sky`, `ground${b.slice(-1)}-field`]))) tex[n] = await PIXI.Assets.load(`${WORLD}/${n}.webp`)
  if (lead) await PIXI.Assets.load(castSheet(lead))
  const bodySheet = await PIXI.Assets.load('/kids/papercut/body/body-atlas.webp')
  const world = new PIXI.Container(), sky = new PIXI.Container(), aloft = new PIXI.Container(), land = new PIXI.Container(), floor = new PIXI.Container(), cast = new PIXI.Container(), air = new PIXI.Container(); world.addChild(sky, aloft, land, floor, cast, air); world.pivot.set(W / 2, H / 2); world.position.set(W / 2, H / 2); app.stage.addChild(world)
  const glow = softDot('rgba(255,236,170,0.95)', 30), haze = softDot('rgba(255,255,255,0.9)'), dark = softDot('rgba(40,34,30,0.9)', 40)

  // ── 무대 ──
  type Layer = { s: PIXI.TilingSprite; par: number; drift: number; y: number }
  const M = 700, tile = (t: PIXI.Texture, y: number, k: number, par: number, h: number, drift = 0): Layer => { const s = new PIXI.TilingSprite({ texture: t, width: W + 2 * M, height: h }); s.tileScale.set(k); s.tilePosition.y = -3 * k; s.position.set(-M, y); return { s, par, drift, y } }
  const part = (t: PIXI.Texture, y0: number, y1: number) => canvasTexture(t.width, (y1 - y0) * t.height, g => g.drawImage(t.source.resource as CanvasImageSource, 0, y0 * t.height, t.width, (y1 - y0) * t.height, 0, 0, t.width, (y1 - y0) * t.height))
  const under = (color: number) => { const s = new PIXI.Graphics().rect(-M, 1070, W + 2 * M, 600).fill(color); return s }, over = (t: PIXI.Texture) => part(t, 0, 0.02)
  const sets: Partial<Record<Bg, { back: PIXI.Container; fore: PIXI.Container; layers: Layer[]; tick?: (t: number, cam: number) => void }>> = {}
  function stage(bg: Bg) {
    const back = new PIXI.Container(), fore = new PIXI.Container(), layers: Layer[] = [], put = (c: PIXI.Container, l: Layer) => { c.addChild(l.s); layers.push(l) }; let tick: ((t: number, cam: number) => void) | undefined
    if (bg === 'day' || bg === 'night') {
      const day = bg === 'day', S = tex[`sky-${bg}`], hills = tex[`hills-${bg}`]
      const top = tile(over(S), -520, 1.5, 0, 501); top.s.tileScale.set(1.5, 40); put(back, top); put(back, tile(S, -20, 1.5, 0.1, 1130))
      if (day) { const clouds = [0, 1, 2, 3, 4].map(i => { const c = new PIXI.Container(); for (let j = 0; j < 5; j++) { const p = new PIXI.Sprite(haze); p.anchor.set(0.5); p.scale.set(0.9 + 0.7 * noise(i * 7 + j), 0.36 + 0.24 * noise(i * 9 + j)); p.position.set((j - 2) * 84, -26 * noise(i * 5 + j)); c.addChild(p) } c.alpha = 0.34; back.addChild(c); return c }); tick = (t, cam) => clouds.forEach((c, i) => { c.x = ((((i * 620 + 80 - cam * 0.16 + t * 9) % 3100) + 3100) % 3100) - 700; c.y = 130 + 210 * noise(i + 3) }) }
      else { const stars = Array.from({ length: 34 }, (_, i) => { const s = new PIXI.Sprite(glow); s.anchor.set(0.5); back.addChild(s); return { s, x: noise(i) * 2600, y: noise(i + 60) * 640, k: 0.035 + 0.05 * noise(i + 90) } }); tick = (t, cam) => stars.forEach((q, i) => { q.s.position.set((((q.x - cam * 0.13) % 2600) + 2600) % 2600 - 500, q.y); q.s.scale.set(q.k * (1 + 0.35 * Math.sin(t * 2.2 + i * 1.7))); q.s.alpha = 0.55 + 0.35 * Math.sin(t * 1.6 + i) }) }
      const far = tile(hills, day ? 640 : 690, 1.35, 0.42, hills.height * 1.35); far.s.tint = day ? 0xbfe6d6 : 0x8fa6c8; far.s.alpha = 0.92; put(back, far); const fill = new PIXI.Graphics().rect(-M, far.y + hills.height * 1.35 - 4, W + 2 * M, 500).fill(day ? 0x7fbf6a : 0x0c2f33); back.addChild(fill)
      put(fore, tile(hills, 1085 - hills.height * (day ? 2.1 : 2.3), day ? 2.1 : 2.3, 1, hills.height * (day ? 2.1 : 2.3) - 8)); fore.addChild(under(day ? 0x9ccb1b : 0x12401f))
    } else if (/^(isle|night6)/.test(bg)) { // 섬 4~6: 장면들의 뒤와 같은 하늘 · 땅. 좌우를 뒤집어 이어 붙인다
      const n = bg.slice(-1), k = 1.3, y0 = -50, mirror = (t: PIXI.Texture, a: number, b: number) => canvasTexture(t.width * 2, (b - a) * t.height, g => { const im = t.source.resource as CanvasImageSource, h = (b - a) * t.height; g.drawImage(im, 0, a * t.height, t.width, h, 0, 0, t.width, h); g.translate(t.width * 2, 0); g.scale(-1, 1); g.drawImage(im, 0, a * t.height, t.width, h, 0, 0, t.width, h) })
      const S = mirror(tex[`ground${n}-sky`], 0, 0.8), G = mirror(tex[`ground${n}-field`], 0, 1), up = mirror(tex[`ground${n}-sky`], 0, 0.02), top = tile(up, y0 - 500, k, 0.22, 501); top.s.tileScale.set(k, 30); put(back, top); put(back, tile(S, y0, k, 0.22, 900 * 0.8 * k)); put(fore, tile(G, y0 + 380 * k, k, 1, 520 * k)); fore.addChild(under(n === '6' ? 0x4d8a52 : 0x74b030))
      if (bg === 'night6') { for (const l of layers) l.s.tint = 0x7583c4; const stars = Array.from({ length: 34 }, (_, i) => { const s = new PIXI.Sprite(glow); s.anchor.set(0.5); back.addChild(s); return { s, x: noise(i) * 2600, y: noise(i + 60) * 560, k: 0.035 + 0.05 * noise(i + 90) } }), moon = new PIXI.Graphics().circle(0, 0, 74).fill(0xfff3d2).circle(-24, -18, 15).fill({ color: 0xd9c9a6, alpha: 0.7 }).circle(20, 16, 21).fill({ color: 0xd9c9a6, alpha: 0.6 }), shine = new PIXI.Sprite(glow); shine.anchor.set(0.5); shine.scale.set(3.4); shine.alpha = 0.45; back.addChild(shine, moon); tick = (t, cam) => { stars.forEach((q, i) => { q.s.position.set((((q.x - cam * 0.2) % 2600) + 2600) % 2600 - 500, q.y); q.s.scale.set(q.k * (1 + 0.35 * Math.sin(t * 2.2 + i * 1.7))) }); moon.position.set(1010, 190); shine.position.copyFrom(moon.position) } }
      else { const clouds = [0, 1, 2, 3, 4].map(i => { const c = new PIXI.Container(); for (let j = 0; j < 5; j++) { const p = new PIXI.Sprite(haze); p.anchor.set(0.5); p.scale.set(0.9 + 0.7 * noise(i * 7 + j), 0.36 + 0.24 * noise(i * 9 + j)); p.position.set((j - 2) * 84, -26 * noise(i * 5 + j)); c.addChild(p) } c.alpha = 0.3; back.addChild(c); return c }); tick = (t, cam) => clouds.forEach((c, i) => { c.x = ((((i * 620 + 80 - cam * 0.26 + t * 9) % 3100) + 3100) % 3100) - 700; c.y = 110 + 190 * noise(i + 3) }) }
    } else if (/^room\d/.test(bg)) {
      const R = tex[bg], k = 1.32, cut = 560 / 900, y0 = 800 - 560 * k, flip = (a: number, b: number) => canvasTexture(R.width * 2, (b - a) * R.height, g => { const im = R.source.resource as CanvasImageSource, h = (b - a) * R.height; g.drawImage(im, 0, a * R.height, R.width, h, 0, 0, R.width, h); g.translate(R.width * 2, 0); g.scale(-1, 1); g.drawImage(im, 0, a * R.height, R.width, h, 0, 0, R.width, h) })
      const up = tile(flip(0, 0.02), y0 - 500, k, 1, 501); up.s.tileScale.set(k, 30); put(back, up); put(back, tile(flip(0, cut), y0, k, 1, 560 * k)); put(fore, tile(flip(cut, 1), 799, k, 1, 340 * k)); fore.addChild(under(bg === 'room3' ? 0xb98a6c : 0xd0a26c))
    } else if (bg === 'room') {
      const wall = tex.room, cut = 0.659, up = tile(over(wall), -500, 1, 0, 501); up.s.tileScale.set(1, 26); put(back, up); put(back, tile(part(wall, 0, cut), 0, 1, 0.5, cut * wall.height))
      const beam = new PIXI.Sprite(canvasTexture(900, 700, g => { g.filter = 'blur(26px)'; g.fillStyle = 'rgba(255,250,222,.9)'; for (const x of [150, 380]) { g.beginPath(); g.moveTo(x, 60); g.lineTo(x + 190, 60); g.lineTo(x + 330, 640); g.lineTo(x + 140, 640); g.fill() } })); beam.blendMode = 'add'; beam.alpha = 0.22; back.addChild(beam); tick = (t, cam) => { beam.x = ((((560 - cam * 0.5) % 2300) + 2300) % 2300) - 500; beam.alpha = 0.2 + 0.03 * Math.sin(t * 0.7) }
      const f = tile(part(wall, cut, 1), cut * wall.height - 1, 1, 1, (1 - cut) * wall.height); put(fore, f); const low = tile(part(wall, 0.9, 1), 1022, 1, 1, 420); low.s.tileScale.set(1, 4.2); put(fore, low)
      const line = new PIXI.Sprite(canvasTexture(8, 60, g => { const q = g.createLinearGradient(0, 0, 0, 60); q.addColorStop(0, 'rgba(120,72,30,.28)'); q.addColorStop(1, 'rgba(120,72,30,0)'); g.fillStyle = q; g.fillRect(0, 0, 8, 60) })); line.width = W + 2 * M; line.position.set(-M, cut * wall.height - 2); fore.addChild(line)
    } else {
      put(back, tile(tex.sea, -260, 1.5, 0.35, 1500, -14)); const shine = new PIXI.Sprite(haze); shine.anchor.set(0.5); shine.scale.set(9, 5); shine.position.set(1050, -60); shine.blendMode = 'add'; shine.alpha = 0.34; back.addChild(shine); 
      const bubbles = Array.from({ length: 16 }, (_, i) => { const b = new PIXI.Graphics().circle(0, 0, 9 + 12 * noise(i)).stroke({ width: 4, color: 0xffffff, alpha: 0.8 }).circle(-4, -4, 3).fill({ color: 0xffffff, alpha: 0.9 }); fore.addChild(b); return b }); tick = t => bubbles.forEach((b, i) => { const k = (t * (0.12 + 0.07 * noise(i + 5)) + noise(i + 30)) % 1; b.position.set(noise(i + 9) * W + 26 * Math.sin(t * 1.6 + i), lerp(1060, -60, k)); b.alpha = 0.55 * hump(k) })
    }
    sky.addChild(back); land.addChild(fore); sets[bg] = { back, fore, layers, tick }
  }
  for (const bg of new Set(shots.map(s => s.bg))) stage(bg)

  // ── 자리: 이어지는 장면은 같은 자리, 아니면 한 걸음 옆 ──
  const RUN = 640, at: number[] = [], runs = shots.map((s, i) => s.pip === 'run' ? Math.max(0, time[i].end + 0.6 - time[i].words[4]) * RUN : 0); shots.forEach((s, i) => { at[i] = i === 0 ? 0 : s.stay ? at[i - 1] : at[i - 1] + STEP + runs[i - 1] })
  const runX = (i: number, t: number) => { const s = Math.max(0, t - time[i].words[4]); return RUN * (s < 0.5 ? s * s : s - 0.25) }

  // ── 물건 · 인물 ──
  type Do = { act?: keyof typeof ACTS; t: number; focus?: Shot['focus']; shot: number }
  type Actor = { item: Item; i: number; born: number; dies: number; dos: Do[]; x: number; y: number; h: number; w: number; mesh: PIXI.MeshPlane; rest: Float32Array; shadow: PIXI.Sprite; dot: PIXI.Sprite; halo?: PIXI.Sprite; lids: { g: PIXI.Graphics; u: number; h: number; r: number }[]; land: number; swapIn?: number; swapOut?: number }
  const actors: Actor[] = []
  const wordAt = (i: number, n?: number) => time[i].words[Math.min(n ?? 99, time[i].words.length - 1)]
  shots.forEach((s, i) => s.items.forEach(item => {
    const x = item.x ?? W / 2, one: Do = { act: item.act, t: wordAt(i, item.actAt) + (item.act === 'leap' ? -0.2 : 0.05), focus: s.focus, shot: i }, same = item.from === 'none' ? actors.find(a => a.item.art === item.art && Math.abs(a.x - at[i] - x) < 1 && at[a.i] === at[i]) : undefined
    if (same) { same.dos.push(one); same.dies = Infinity; return }
    const t = tex[item.art], h = item.h ?? 600, w = t.width / t.height * h, mesh = new PIXI.MeshPlane({ texture: t, verticesX: COLS, verticesY: ROWS }), rest = Float32Array.from({ length: COLS * ROWS * 2 }, (_, q) => { const v = q >> 1; return q % 2 ? -h * (1 - Math.floor(v / COLS) / (ROWS - 1)) : ((v % COLS) / (COLS - 1) - 0.5) * w })
    const shadow = new PIXI.Sprite(canvasTexture(t.width / 4 + 60, t.height / 4 + 60, g => { g.filter = 'blur(9px)'; g.drawImage(t.source.resource as CanvasImageSource, 30, 30, t.width / 4, t.height / 4); g.filter = 'none'; g.globalCompositeOperation = 'source-in'; g.fillStyle = '#2b1c10'; g.fillRect(0, 0, 9999, 9999) })); shadow.anchor.set(0.5, 1 - 30 / (t.height / 4 + 60)); const dot = new PIXI.Sprite(dark); dot.anchor.set(0.5)
    const lids = (meta[item.art]?.eyes ?? []).map(([u, v, r, color]) => { const R = Math.max(...meta[item.art].eyes!.map(e => e[2])) * w * 1.16, g = new PIXI.Graphics().circle(0, 0, R).fill(color).moveTo(-R * 0.86, -R * 0.1).quadraticCurveTo(0, R * 0.85, R * 0.86, -R * 0.1).stroke({ width: Math.max(4, R * 0.3), color: 0x4a2c1c, cap: 'round' }); return { g, u: u - 0.5, h: 1 - v, r: R } })
    const from = item.word != null ? wordAt(i, item.word) - 0.2 : i === 0 ? 0.3 : time[i].start + (item.kind !== 'sky' ? 0.24 : shots[i - 1].bg !== s.bg ? 0.36 : 0.12), a: Actor = { item, i, born: from, dies: Infinity, dos: [one], x: at[i] + x, y: item.y ?? (item.kind === 'sky' ? 420 : GROUND + 14), h, w, mesh, rest, shadow, dot, lids, land: from + (item.from === 'pop' ? 0.34 : item.from === 'left' || item.from === 'right' ? 0.75 : item.kind === 'sky' || item.from === 'below' ? 0.55 : 0.44) }
    if (s.swap) { const b = actors[actors.length - 1], q = wordAt(i, 3) - 0.1; b.swapOut = q; a.swapIn = q; a.born = q - 0.22 }
    if (item.glow) { a.halo = new PIXI.Sprite(glow); a.halo.anchor.set(0.5); a.halo.blendMode = 'add'; (item.kind === 'sky' ? aloft : cast).addChild(a.halo) }
    const home = (item.kind === 'sky' && !item.over) || item.front ? aloft : cast; if (item.kind !== 'sky' && !item.front) floor.addChild(shadow, dot); home.addChild(mesh, ...lids.map(l => l.g)); actors.push(a)
  }))
  // 이어지는 장면에 다시 나오지 않으면 물러난다(keep 이 남긴 만큼은 있는다)
  for (const a of actors) { const lastDo = a.dos[a.dos.length - 1].shot, next = Math.max(lastDo, a.i + (a.item.keep ?? 0)) + 1; if (shots[next]?.stay && a.swapOut == null) a.dies = time[next].start - 0.05 }

  // ── 핍: 자리마다 한 벌 ──
  type Pip = { rig: PipRig; at: number; from: number; shots: number[]; dot: PIXI.Sprite }
  const pips: Pip[] = [], kit = makeBodyKit(PIXI as never, bodySheet as PIXI.Texture)
  shots.forEach((s, i) => { if (!s.pip) return; const old = pips.find(p => p.at === at[i]); if (old) { old.shots.push(i); return } const rig = pipRig(PIXI as never, BODY_RIG, kit.sprite, s.pipH ?? 740), dot = new PIXI.Sprite(dark); dot.anchor.set(0.5); floor.addChild(dot); cast.addChildAt(rig.view, 0); pips.push({ rig, at: at[i], from: i, shots: [i], dot }) })
  const dust: { x: number; y: number; t: number; n: number; big?: number }[] = [], bits = Array.from({ length: 40 }, () => { const s = kit.sprite('dust'); air.addChild(s); return { s, k: s.scale.x } })
  for (const a of actors) { if (a.item.kind !== 'sky' && !a.item.front && a.item.from !== 'none') dust.push({ x: a.x, y: GROUND, t: a.land, n: 9, big: a.w }); for (const d of a.dos) if (d.act === 'leap') dust.push({ x: a.x, y: GROUND, t: d.t + 0.76, n: 7, big: a.w }) }
  const wind = new PIXI.Graphics(); cast.addChildAt(wind, 0)
  const rainShot = shots.findIndex(s => s.rain), drops = rainShot < 0 ? [] : Array.from({ length: 66 }, (_, i) => { const s = new PIXI.Sprite(tex[`drop${1 + i % 3}`]); s.anchor.set(0.5); const near = i % 3 !== 2; (near ? air : aloft).addChild(s); return { s, near, x: noise(i + 1) * 1900 - 180, k: (near ? 0.74 : 0.42) * (0.7 + 0.6 * noise(i + 40)), v: 0.62 + 0.5 * noise(i + 70), p: noise(i + 100) } }), wet = new PIXI.Graphics(); if (rainShot >= 0) floor.addChild(wet)
  // 가장자리를 살짝 가라앉혀 눈이 가운데로 모이게
  const edge = new PIXI.Sprite(canvasTexture(384, 256, g => { const q = g.createRadialGradient(192, 118, 90, 192, 128, 250); q.addColorStop(0, 'rgba(60,40,60,0)'); q.addColorStop(1, 'rgba(50,34,60,.2)'); g.fillStyle = q; g.fillRect(0, 0, 384, 256) })); edge.width = W; edge.height = H; edge.blendMode = 'multiply'; app.stage.addChild(edge)

  function poseMesh(a: Actor, t: number) {
    const buf = a.mesh.geometry.getBuffer('aPosition'), v = buf.data as Float32Array, idle = t * 1.7 + a.i
    let bend = (_u: number, h: number): readonly [number, number] => [a.item.kind === 'cast' ? 0.006 * a.h * h * Math.sin(idle) : 0, a.item.kind === 'cast' ? -0.008 * a.h * h * Math.sin(idle * 1.3) : 0], body = { x: 0, y: 0, r: 0, sx: 1, sy: 1 }, pivot = 'bottom'
    for (const d of a.dos) {
      const s = t - d.t; if (d.focus) { const e = ramp(s, -0.5, -0.1) * (1 - ramp(s, 1.0, 1.5)), wob = Math.sin(s * 9) * e, base = bend; bend = (u, h) => { const [bx, by] = base(u, h); if (d.focus === 'ear') { const k = clamp((Math.abs(u) - 0.3) / 0.14) * (u > 0 ? 1 : 0); return [bx + 0.03 * a.h * k * wob, by - 0.05 * a.h * k * (0.5 + 0.5 * wob)] } if (d.focus === 'mouth') { const q = Math.exp(-((u / 0.13) ** 2) - ((h - 0.29) / 0.12) ** 2); return [bx + u * 0.42 * a.w * q * (0.5 + 0.5 * wob) * e, by + (h - 0.29) * -0.5 * a.h * q * (0.5 + 0.5 * wob) * e] } return [bx, by] } }
      if (!d.act || s < 0) continue
      const A = ACTS[d.act] as { pivot?: string; body?: (k: number, n: number, H: number, t: number) => Partial<typeof body>; bend?: (k: number, n: number, t: number) => (u: number, h: number, H: number) => readonly number[] }, D = d.act === 'leap' ? 1.05 : 1.35, n = s < D ? 1 : 2, k = clamp((n === 1 ? s : s - D) / D), gain = n === 1 ? 1 : 0.55; if (n === 2 && (k >= 1 || d.act === 'leap')) continue
      if (A.body) { const b = A.body(k, 2, a.h, t); body = { x: body.x + (b.x ?? 0) * gain, y: body.y + (b.y ?? 0) * gain, r: body.r + (b.r ?? 0) * gain, sx: body.sx * (1 + ((b.sx ?? 1) - 1) * gain), sy: body.sy * (1 + ((b.sy ?? 1) - 1) * gain) }; pivot = A.pivot ?? pivot }
      if (A.bend) { const q = A.bend(k, 2, t), base = bend; bend = (u, h) => { const [x, y] = q(u, h, a.h), [bx, by] = base(u, h); return [bx + x * gain, by + y * gain] } }
    }
    for (let i = 0; i < a.rest.length; i += 2) { const x = a.rest[i], y = a.rest[i + 1], [dx, dy] = bend(x / a.w, -y / a.h); v[i] = x + dx; v[i + 1] = y + dy }
    buf.update(); return { body, bend }
  }

  function drawActor(a: Actor, t: number) {
    const on = t >= a.born && t < a.dies + 0.3; for (const o of [a.mesh, a.shadow, a.dot, a.halo, ...a.lids.map(l => l.g)]) if (o) o.visible = on; if (!on) return
    const { body, bend } = poseMesh(a, t), s = t - a.born, q = t - a.land, from = a.item.from, sq = squash(q) * (a.item.hard ? 0.35 : 1); let x = a.x, y = a.y, sx = 1, sy = 1, r = 0, air_ = 0
    if (a.swapIn != null) { const k = clamp(s / 0.55); sx = Math.sin(Math.PI / 2 * EASE.back(k)); r = -0.25 * (1 - k); sy = lerp(0.9, 1, k) }
    else if (a.item.kind === 'sky' && from !== 'left') { const e = spring(s, 5.2, 4.2); y = lerp(1500, a.y, e); r = 0.5 * (1 - e) }
    else if (from === 'left' || from === 'right') { const k = EASE.out(clamp(s / 0.95)), d = from === 'left' ? -1 : 1; x += d * 1350 * (1 - k); const hop = a.item.kind === 'sky' ? 0 : Math.abs(Math.sin(k * Math.PI * 3)) * 46 * (1 - k * 0.5); y -= hop; air_ = hop; r = -d * 0.14 * hump(k); if (a.item.kind === 'sky') y += 60 * Math.sin(k * 5) * (1 - k) }
    else if (from === 'below') { const e = spring(s, 8, 6); y = a.item.front ? lerp(a.y + a.h, a.y, e) : a.y; if (!a.item.front) { sy = Math.max(0.01, e); sx = 1 + 0.25 * (1 - e) } }
    else if (from === 'pop') { const k = clamp(s / 0.34), e = spring(s, 11, 7); sx = sy = Math.max(0.01, e); air_ = 90 * hump(k); y -= air_; sx *= 1 + 0.14 * sq; sy *= 1 - 0.16 * sq }
    else if (from !== 'none' && a.item.kind !== 'sky') { const k = clamp(s / 0.44); air_ = (1 - k * k) * 1080; y -= air_; r = 0.09 * (1 - k); if (k < 1) { sy = 1.08; sx = 0.95 } else { sx = 1 + 0.15 * sq; sy = 1 - 0.19 * sq } }
    const out = t > a.dies ? 1 - EASE.in(clamp((t - a.dies) / 0.26)) : 1; if (a.swapOut != null && t > a.swapOut - 0.26) sx *= Math.max(0.001, Math.cos(Math.PI / 2 * clamp((t - a.swapOut + 0.26) / 0.26))); if (a.swapOut != null && t > a.swapOut) a.mesh.visible = false
    if (a.item.art === 'sun') r += t * 0.16; if (a.item.kind === 'sky' && q > -0.2) { const hit = Math.max(...a.dos.map(d => hump((t - d.t) / 0.7))); sx *= 1 + 0.07 * hit; sy *= 1 + 0.07 * hit; y += 9 * Math.sin(t * 1.5 + a.x); if (a.item.art === 'moon') r += 0.06 * Math.sin(t * 1.3); if (a.item.art === 'star') r += 0.05 * Math.sin(t * 1.9 + a.x) + 0.14 * hit }
    sx *= body.sx * out; sy *= body.sy * out; x += body.x; y += body.y; r += body.r; air_ += Math.max(0, -body.y)
    const m = a.mesh, mid = a.item.kind === 'sky'; m.pivot.set(0, mid ? -a.h / 2 : 0); m.position.set(x, y); m.rotation = r; m.scale.set(sx, sy)
    if (mid && a.item.kind === 'sky') m.y = y
    // 땅 그림자: 높이 뜰수록 옅고 넓다
    const lift = clamp(air_ / 420); a.dot.position.set(x, a.y - 4); a.dot.width = a.w * (0.86 + 0.5 * lift) * Math.abs(sx); a.dot.height = 54 + 26 * lift; a.dot.alpha = 0.5 * (1 - 0.8 * lift) * out; const S = a.h / tex[a.item.art].height * 4; a.shadow.position.set(x + 8 + air_ * 0.5, a.y - 6); a.shadow.scale.set(S * sx, S * 0.3 * sy); a.shadow.skew.set(-1.02, 0); a.shadow.alpha = 0.2 * (1 - lift) * out
    if (a.halo) { const e = clamp(s / 1.2), beat = 1 + 0.05 * Math.sin(t * 2.1); a.halo.position.set(x, mid ? y : y - a.h / 2); a.halo.scale.set(a.h / 256 * 2.6 * beat); const dayEgg = a.item.kind !== 'sky' && shots.some((z, i) => i > a.i && at[i] === at[a.i] && z.bg === 'day') ? 1 - ramp(t, time[a.i].end, time[a.i].end + 0.8) : 1; a.halo.alpha = 0.55 * e * dayEgg * out }
    // 깜박임
    const focus = a.dos.find(d => d.focus === 'eyes'), cyc = (t + a.i * 0.77) % 2.9; let shut = cyc < 0.13 ? 1 : 0; const both = shut
    a.lids.forEach((l, i) => { let on_ = both; if (focus) { const w0 = wordAt(focus.shot, 3), u = t - w0; if (u > -0.1 && u < 1.6) on_ = (i === 0 ? (u > 0 && u < 0.2) : (u > 0.38 && u < 0.58)) || (u > 0.95 && u < 1.1) ? 1 : 0 } l.g.visible = !!on_ && a.mesh.visible; const [dx, dy] = bend(l.u, l.h), c = Math.cos(r), n = Math.sin(r), px = (l.u * a.w + dx) * sx, py = (-l.h * a.h + dy + (mid ? a.h / 2 : 0)) * sy; l.g.position.set(x + px * c - py * n, y + px * n + py * c); l.g.rotation = r; l.g.scale.set(sx, sy) }); shut = 0
  }

  function drawPip(p: Pip, t: number) {
    const R = p.rig, J = (n: string) => R.joint(n); R.reset(); let i = p.shots[0]; for (const q of p.shots) if (t >= time[q].start - 0.1) i = q
    const s = shots[i], T = time[i], pose = s.pip as Pose, on = t > time[p.shots[0]].start - 1.2 && t < time[p.shots[p.shots.length - 1]].end + 1.3; R.view.visible = p.dot.visible = on; if (!on) return
    let x = p.at + (s.pipX ?? W / 2), y = GROUND, r = 0; const e = EASE.back(clamp((t - T.start - 0.25) / 0.55)), soft = ramp(t, T.start + 0.2, T.start + 0.8), hit = (n: number) => t - wordAt(i, n), last = t - wordAt(i)
    // 숨 · 아가미 · 꼬리는 늘 살아 있다
    J('body').scale.set(1 + 0.006 * Math.sin(t * 2.4), 1 + 0.011 * Math.sin(t * 2.4 + 1)); J('tail').rotation = 0.1 * Math.sin(t * 1.9); for (const [k, n] of ['1', '2', '3'].entries()) { J(`gill-l${n}`).rotation = 0.06 * Math.sin(t * 2.6 + k * 0.7); J(`gill-r${n}`).rotation = -0.06 * Math.sin(t * 2.6 + k * 0.7 + 0.4) } J('head').rotation = 0.025 * Math.sin(t * 1.4); for (const q of ['l', 'r']) { J(`arm-upper-${q}`).scale.y = 1 }
    /** 뻗는 팔은 뻗는 만큼 늘어난다 */ const long = (q: 'l' | 'r', k: number) => { J(`arm-upper-${q}`).scale.y = lead ? 1 : k }
    let look = [0, 0], saying = T.talk.some(([p, q]) => t >= p && t < q), open = saying && Math.sin((t - T.speech) * 15) > -0.15, hop = 0; const wave = Math.sin(t * 9)
    const first = p.shots[0] === i && i > 0 ? 0 : 0; void first
    if (pose === 'wave') { R.front('arm-upper-r', true); R.openHand('r', e > 0.4); R.reach('r', lerp(1214, 1600 + 50 * wave, e), lerp(1344, 700, e)); long('r', 1 + 0.3 * e); hop = 70 * hump(last / 0.5) + 40 * hump((last - 0.5) / 0.4); J('head').rotation -= 0.06 * soft }
    else if (pose === 'arm') { const k = hump(last / 0.9); R.front('arm-upper-r', true); R.reach('r', lerp(1214, 1680, e), lerp(1344, 1050 - 60 * k * Math.sin(last * 12), e)); long('r', 1 + 0.32 * e); look = [16 * soft, 6 * soft]; J('head').rotation += 0.07 * soft }
    else if (pose === 'hand') { R.front('arm-upper-r', true); R.openHand('r', true); R.reach('r', 1560 + 46 * wave * clamp((t - T.words[2]) / 0.2), lerp(1050, 760, e)); long('r', 1.3); look = [18, -6]; J('head').rotation += 0.09 }
    else if (pose === 'up') { const a = ramp(t, T.words[0] - 0.1, T.words[0] + 0.25), b = ramp(t, T.words[1] - 0.1, T.words[1] + 0.25), c = ramp(t, wordAt(i) - 0.15, wordAt(i) + 0.2); R.front('arm-upper-r', true); R.openHand('r', a > 0.5); R.reach('r', lerp(1214, 1600, a) - 60 * b - 90 * c, 1344 - 300 * a - 230 * b - 320 * c); long('r', 1 + 0.2 * a + 0.12 * b + 0.26 * c); hop = 26 * hump(hit(0) / 0.4) + 48 * hump(hit(1) / 0.45) + 130 * hump(last / 0.6); look = [8 * a, -16 * a]; J('head').rotation += 0.07 * b }
    else if (pose === 'show' || pose === 'host') { R.front('arm-upper-r', true); R.openHand('r', e > 0.5); R.reach('r', lerp(1214, 1650, e), lerp(1344, 1120 + 20 * wave * 0.4, e)); long('r', 1 + 0.25 * e); look = [18 * soft, 8 * soft]; J('head').rotation += 0.08 * soft; if (pose === 'host') { R.front('arm-upper-l', true); R.reach('l', lerp(714, 420, e), lerp(1346, 980, e)); hop = 60 * hump(last / 0.5) } else hop = 34 * hump(last / 0.45) }
    else if (pose === 'happy') { const a = ramp(t, wordAt(i, 4) - 0.2, wordAt(i, 4) + 0.3), k = 1 - a; R.front('arm-upper-r', true); R.front('arm-upper-l', true); R.reach('r', lerp(lerp(1214, 1680, e), 1560, a), lerp(lerp(1344, 1050, e), 560 + 40 * wave, a)); long('r', 1 + 0.3 * e); if (a > 0) { R.openHand('r', true); R.openHand('l', a > 0.5); R.reach('l', lerp(714, 370, a), lerp(1346, 560 - 40 * wave, a)); long('l', 1 + 0.3 * a) } const u = t - wordAt(i); hop = 120 * hump(u / 0.55) + 90 * hump((u - 0.55) / 0.5) + 50 * hump((u - 1.05) / 0.42); r = 0.05 * Math.sin(u * 8) * a; look = [14 * k * soft, 0]; if (a > 0.5) open = true }
    else if (pose === 'leg' || pose === 'foot') { const k = pose === 'leg' ? e : 1, tap = pose === 'foot' ? hump(((t - T.words[3]) % 0.52) / 0.52) * (t > T.words[3] ? 1 : 0) : 0.4 * Math.sin(last * 9) * clamp(last / 0.2) * (1 - clamp((last - 0.9) / 0.4)); J('leg-upper-l').rotation = pose === 'leg' ? 0.98 * k + 0.12 * tap : 0.36; J('leg-lower-l').rotation = pose === 'leg' ? 0.18 * k + 0.12 * tap : 0.1 + 0.42 * tap; for (const q of ['l', 'r'] as const) { R.front(`arm-upper-${q}`, true); R.reach(q, q === 'l' ? lerp(714, 470, k) : lerp(1214, 1460, k), lerp(1345, 1080, k)) } r = pose === 'leg' ? 0.07 * k : 0.03; look = [-12 * soft, 14 * soft]; J('head').rotation -= 0.07 * soft }
    else if (pose === 'run') { // 다리를 보여 주고(Here is my leg) 달린다
      const show = hump(clamp((t - T.start - 0.3) / Math.max(0.6, T.words[4] - T.start - 0.3))), go = ramp(t, T.words[4] - 0.05, T.words[4] + 0.4), step = Math.max(0, t - T.words[4]) * 14.5, q = Math.sin(step), up = Math.abs(Math.cos(step)); x += runX(i, t); y -= 34 * up * go; r = 0.22 * go; J('leg-upper-l').rotation = 0.9 * show * (1 - go) + 1.05 * q * go; J('leg-upper-r').rotation = -1.05 * q * go; J('leg-lower-l').rotation = (0.25 + 0.75 * Math.max(0, q)) * go; J('leg-lower-r').rotation = (0.25 + 0.75 * Math.max(0, -q)) * go
      if (go > 0) { R.front('arm-upper-l', true); R.front('arm-upper-r', true); J('arm-upper-l').rotation = (-0.9 * q + 0.1) * go; J('arm-upper-r').rotation = (0.9 * q - 0.1) * go; J('arm-lower-l').rotation = J('arm-lower-r').rotation = -1.25 * go; J('head').rotation = -0.14 * go + 0.03 * q; J('tail').rotation = -0.25 * go + 0.12 * q * go; for (const [k, n] of ['1', '2', '3'].entries()) { J(`gill-l${n}`).rotation = (0.14 + 0.05 * Math.sin(step * 2 + k)) * go; J(`gill-r${n}`).rotation = (0.22 + 0.05 * Math.sin(step * 2 + k)) * go } if (go > 0.6) open = true }
      wind.clear(); if (go > 0.3) for (let k = 0; k < 8; k++) { const z = (t * 1.9 + k * 0.37) % 1, wy = GROUND - 610 + k * 72, wx = x - 210 - 420 * z - (k % 3) * 50; wind.moveTo(wx, wy).lineTo(wx - 140 - (k % 2) * 80, wy).stroke({ width: 10, color: 0xffffff, alpha: 0.55 * hump(z) * go, cap: 'round' }) }
    } else if (pose === 'sit') { const j = clamp((t - T.words[1] + 0.1) / 0.5), fold = ramp(j, 0.35, 1); hop = 90 * hump(j); const low = ((1760 - 1430) * 740 / 1608 - 40) * fold; y += low; const sq = squash(t - T.words[1] - 0.4); R.view.scale.y = R.view.scale.x * (1 - 0.1 * sq); for (const [q, d] of [['l', 1], ['r', -1]] as const) { J(`leg-upper-${q}`).zIndex = fold > 0.3 ? 40 : 1; J(`leg-upper-${q}`).rotation = d * 1.12 * fold; J(`leg-lower-${q}`).rotation = d * 0.12 * fold + 0.1 * Math.sin(t * 5 + (d > 0 ? 0 : 2)) * fold; R.front(`arm-upper-${q}`, fold > 0.3); if (fold > 0) R.reach(q, lerp(q === 'l' ? 714 : 1214, q === 'l' ? 876 : 1054, fold), lerp(1345, 1400, fold)) } }
    else if (pose === 'look') { // 몸을 기울여 들여다본다. 손을 눈가에 댄다
      R.front('arm-upper-l', true); R.reach('l', lerp(714, 640, e), lerp(1346, 700, e)); R.front('arm-upper-r', true); R.reach('r', lerp(1214, 1380, e), lerp(1344, 1240, e)); r = 0.075 * soft; x += 26 * soft; J('head').rotation += 0.07 * soft + 0.025 * Math.sin(t * 2.2); look = [18 * soft, 6 * soft]; hop = 22 * hump(last / 0.4) }
    else if (pose === 'drag') { // 뒤로 버티며 세 번 끈다
      const n = Math.max(0, T.words.length - 3), tug = Math.max(...[0, 1, 2].map(k => hump((t - T.words[n + k]) / 0.42))); for (const q of ['l', 'r'] as const) { R.front(`arm-upper-${q}`, true); R.openHand(q, true); R.reach(q, lerp(q === 'l' ? 714 : 1214, q === 'l' ? 1420 : 1640, e), lerp(1345, 1190 + (q === 'l' ? 50 : -20), e)) } r = -0.05 * soft - 0.16 * tug; x -= 40 * tug; look = [16, 6]; J('head').rotation += 0.1 * soft }
    else if (pose === 'wonder') { R.front('arm-upper-l', true); R.reach('l', lerp(714, lead ? 850 : 900, e), lerp(1346, lead ? 1075 : 985, e)); J('head').rotation += 0.12 * soft + 0.02 * Math.sin(t * 3); look = [18 * soft, 12 * soft]; r = 0.02 * soft }
    if (pose !== 'sit') R.view.scale.y = R.view.scale.x * (1 - 0.05 * (hop > 0 ? 0 : 0))
    if (!saying && t >= T.speech - 0.15 && t < (T.talk.at(-1)?.[1] ?? T.speech)) open = false // 문장 사이의 쉼
    y -= hop; R.mouth(open ? 'mouthOpen' : 'mouthSmile'); const c = (t + 1.3) % 3.1; R.eyes(c > 0.13, look[0], look[1]); if (s.mood && soft > 0.3) { R.face(s.mood); if (c <= 0.13) R.eyes(false); if (t >= T.speech - 0.15 && t < (T.talk.at(-1)?.[1] ?? T.speech)) R.mouth(open ? 'mouthOpen' : 'mouthSmile') /* 웃는 얼굴이어도 문장 사이의 쉼에서는 입을 다문다 */ }
    R.view.position.set(x, y); R.view.rotation = r; const lift = clamp(hop / 260); p.dot.position.set(x, GROUND + 4); p.dot.width = 330 * (1 + 0.25 * lift) * (pose === 'sit' ? 1.25 : 1); p.dot.height = 56; p.dot.alpha = 0.5 * (1 - 0.6 * lift)
  }

  // 바람 줄기와 눈: 그 장면 동안만
  const airy = new PIXI.Graphics(); air.addChild(airy)
  const breeze = (t: number) => { airy.clear(); shots.forEach((s, i) => { if (!s.gust && !s.snow) return; const T = time[i], a = ramp(t, T.start + 0.1, T.start + 0.7) * (1 - ramp(t, T.end - 0.2, T.end + 0.3)); if (a <= 0) return
    if (s.gust) for (let k = 0; k < 9; k++) { const z = (t * (0.5 + 0.16 * noise(k)) + noise(k + 20)) % 1, x0 = at[i] - 300 + 2300 * z, y0 = 120 + 620 * noise(k + 9), n = 240 + 160 * noise(k + 3), o = 0.5 * a * hump(z); airy.moveTo(x0 - n, y0); for (let j = 1; j <= 14; j++) airy.lineTo(x0 - n + (n * j) / 14, y0 + 16 * Math.sin(j * 0.55 + t * 2 + k)); if (k % 3 === 0) for (let j = 0; j < 12; j++) { const g = j * 0.5, R0 = 30 - j * 2; airy.lineTo(x0 + Math.sin(g) * R0, y0 + 16 * Math.sin(14 * 0.55 + t * 2 + k) - 30 + Math.cos(g) * R0) } airy.stroke({ width: 8, color: 0xffffff, alpha: o, cap: 'round', join: 'round' }) }
    if (s.snow) for (let k = 0; k < 70; k++) { const z = (t * (0.1 + 0.07 * noise(k)) + noise(k + 40)) % 1; airy.circle(at[i] - 200 + 1950 * noise(k + 80) + 34 * Math.sin(t * 0.9 + k), -120 + 1080 * z, 6 + 9 * noise(k + 11)).fill({ color: 0xffffff, alpha: 0.92 * a }) } }) }

  const veil = new PIXI.AlphaFilter({ alpha: 1 }); veil.resolution = 0.75; const leave = new PIXI.AlphaFilter({ alpha: 1 }); leave.resolution = 0.75
  const pose = shots.map((s, i) => ({ x: at[i] + W / 2 + (s.cam?.x ?? 0), y: H / 2 + (s.cam?.y ?? 0), z: s.cam?.z ?? 1 }))
  function camera(t: number) {
    let i = 0; for (let k = 0; k < shots.length; k++) if (t >= time[k].start - 0.34) i = k
    const T = time[i], slow = clamp((t - T.start) / (T.end - T.start)), b = { ...pose[i] }; if (shots[i].pip === 'run') b.x += runX(i, t) + 60 * ramp(t, T.words[4], T.words[4] + 0.8); b.z *= 1 + 0.035 * slow
    if (i === 0) { const k = glide(clamp(t / 1.3)); return { x: b.x, y: b.y + 40 * (1 - k), z: b.z * lerp(1.14, 1, k) } }
    const k = glide(clamp((t - T.start + 0.34) / (shots[i].stay ? 0.95 : 1.12))), a = { ...pose[i - 1] }; if (shots[i - 1].pip === 'run') a.x += runX(i - 1, t) + 60; a.z *= 1.035
    return { x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k), z: lerp(a.z, b.z, k) - (shots[i].stay ? 0 : 0.05 * hump(k)) }
  }
  function draw(t: number) {
    const c = camera(t); world.scale.set(c.z); world.pivot.set(W / 2, H / 2); world.position.set(W / 2, H / 2 - (c.y - H / 2) * c.z)
    // 배경: 바뀌는 동안 새 배경이 위에서 밝아 온다
    let i = 0; for (let k = 0; k < shots.length; k++) if (t >= time[k].start - 0.2) i = k
    const now = shots[i].bg, was = i ? shots[i - 1].bg : now, k = now === was ? 1 : ramp(t, time[i].start - 0.2, time[i].start + 0.5)
    for (const [n, q] of Object.entries(sets) as [Bg, NonNullable<(typeof sets)[Bg]>][]) { const a = n === now ? k : n === was && k < 1 ? 1 : 0; q.back.visible = q.fore.visible = a > 0; if (!a) continue; for (const c of [q.back, q.fore]) c.filters = k < 1 ? n === now ? [veil] : c === q.fore ? [leave] : [] : []; veil.alpha = k; leave.alpha = 1 - ramp(k, 0.35, 1); if (n === now) { sky.addChild(q.back); land.addChild(q.fore) } const cam = c.x - W / 2; for (const l of q.layers) l.s.tilePosition.x = M - cam * l.par + l.drift * t; q.tick?.(t, cam) }
    for (const g of [aloft, floor, cast]) g.x = -(c.x - W / 2)
    air.x = -(c.x - W / 2); for (const a of actors) drawActor(a, t); for (const p of pips) drawPip(p, t)
    // 먼지: 닿은 순간 양옆으로
    for (const b of bits) b.s.visible = false; let used = 0; const fresh = [...dust]; shots.forEach((s, q) => { if (s.pip === 'run') for (let n = 0; n < 30; n++) { const tt = time[q].words[4] + 0.25 + n * 0.21; fresh.push({ x: at[q] + W / 2 + runX(q, tt) - 60, y: GROUND, t: tt, n: 3, big: 60 }) } })
    for (const d of fresh) { const s = t - d.t; if (s < 0 || s > 0.75) continue; for (let n = 0; n < d.n && used < bits.length; n++) { const b = bits[used++], side = n % 2 ? 1 : -1, v = noise(n + d.x), k2 = s / 0.75; b.s.visible = true; b.s.position.set(d.x + side * ((d.big ?? 100) * 0.4 + (130 + 190 * v) * EASE.out(k2)), d.y - (40 + 60 * noise(n + d.t)) * hump(k2)); b.s.scale.set(b.k * (0.9 + 1.2 * v) * (1 - k2 * 0.5)); b.s.alpha = 0.75 * (1 - k2) } }
    if (rainShot >= 0) { const T = time[rainShot], a = ramp(t, T.start - 0.1, T.start + 0.7) * (1 - ramp(t, T.end - 0.1, T.end + 0.5)); wet.clear(); drops.forEach((d, n) => { const z = (t * d.v + d.p) % 1, x = at[rainShot] + d.x - 60 * z, bottom = d.near ? GROUND + 40 + 60 * noise(n) : 800; d.s.visible = a > 0.01; d.s.position.set(x, lerp(-190, bottom, z)); d.s.scale.set(d.k * 0.94, d.k * 1.06); d.s.rotation = 0.05; d.s.alpha = a * (z > 0.985 ? 0 : 1); const s = z * 1 / d.v; if (d.near && s < 0.4) wet.ellipse(x + 60, bottom + 8, 80 * s / 0.4, 17 * s / 0.4).stroke({ width: 5, color: 0xeaf6ff, alpha: 0.8 * a * (1 - s / 0.4) }) }) }
    breeze(t); app.render()
  }
  return { draw, end: time[time.length - 1].end, time }
}
