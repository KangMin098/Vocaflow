// apps/web/src/components/kids/papercut/motion/thing/puppet-scene.ts
// 인형극 — 낱말 그림 한 장이 종이 인형이 되어 그 낱말의 짓을 세 번 한다. 그림을 그물로 나눠 발은 땅에 붙인 채 몸만 휘고 늘인다.
// 몸짓은 낱말이 아니라 「짓의 갈래」로 만든다(ACTS). 새 낱말은 등록표 한 줄: template puppet · spec { act, h, flip? }.
// 모든 짓은 같은 문법을 따른다: 반대로 잠깐 당겼다가(예비) → 하고 → 조금 넘쳤다가 제자리(여운). 위쪽일수록 늦게 따라온다.
import { inked } from '../world/ground'
import type { Container, Sprite, Texture } from 'pixi.js'
import type { ShellHandle, ShellIO } from '../MomentShell'
import type { SceneContext } from '../PixiStage'
import { makeBodyKit } from '../body/parts'
import { EASE } from '../castle/tweens'
import { stageAct } from '../home/act'
import { cutHome } from '../home/parts'
import { pictureTexture, type PictureRef } from '../picture'
import { THING_SEQUENCES, type PuppetSpec } from './parts'
import type { PlaceAssets } from './place-scene'

const clamp = (k: number) => Math.min(1, Math.max(0, k)), lerp = (a: number, b: number, k: number) => a + (b - a) * k, hump = (k: number) => Math.sin(Math.PI * clamp(k)), TAU = Math.PI * 2
/** 예비 → 짓 → 여운. 0 에서 0 으로 돌아온다 */
const stroke = (k: number, back = 0.35) => { const b = -back * hump(k / 0.3), go = k < 0.24 ? 0 : k < 0.52 ? EASE.out((k - 0.24) / 0.28) : 1 - EASE.inOut(clamp((k - 0.56) / 0.34)); return b + go + 0.07 * hump((k - 0.88) / 0.12) * -1 }
/** 천천히 갔다가 머물고 돌아온다 */
const hold = (k: number) => EASE.back(clamp(k / 0.36)) * (1 - EASE.inOut(clamp((k - 0.68) / 0.32)))
/** 통째의 자리 · 돌림 · 크기 */
type Body = { x: number; y: number; r: number; sx: number; sy: number }
/** 한 점의 밀림. u = 가로(-0.5~0.5) · h = 높이(0 발 ~ 1 꼭대기) · H = 키 */
type Bend = (u: number, h: number, H: number) => readonly [dx: number, dy: number]
type Fx = 'dust' | 'none'
type Act = { fx?: Fx; /** 조각이 튀는 때(한 번 안의 0~1) */ hit?: number; pivot?: 'top' | 'middle'; body?: (k: number, n: number, H: number, t: number) => Partial<Body>; bend?: (k: number, n: number, t: number) => Bend }

const lag = (k: number, h: number, by = 0.14) => clamp(k - by * h)
export const ACTS = {
  /** 앞으로 숙였다 편다: dig · feed · pour · bite */
  lean: { fx: 'dust', hit: 0.5, bend: k => (_u, h, H) => { const s = stroke(lag(k, h, 0.08)); return [0.17 * H * h * h * s, 0.05 * H * h * h * Math.max(0, s)] }, body: k => ({ sy: 1 - 0.05 * Math.max(0, stroke(k)) }) },
  /** 돌려 젓는다: mix · stir · captain */
  churn: { bend: (k, _n, t) => (u, h, H) => { const a = TAU * 2 * lag(k, h, 0.08) + t * 0; return [0.06 * H * h ** 1.4 * Math.sin(a), 0.026 * H * h * Math.cos(a) + 0.03 * H * u * Math.sin(a) * h] } },
  /** 들썩들썩 떤다: laugh · shake · cough · bark */
  shake: { hit: 0.1, bend: k => (u, h, H) => { const e = hump(k) ** 0.6, a = TAU * 5 * k - 1.1 * h; return [0.022 * H * h * Math.sin(a) * e, -0.05 * H * h * Math.abs(Math.sin(a)) * e + 0.012 * H * u * Math.sin(a * 2) * e] } },
  /** 위로 길게 편다: stretch · lift · blow · know */
  stretch: { bend: k => (u, h, H) => { const s = stroke(lag(k, h, 0.1), 0.45); return [-0.2 * H * u * 0.55 * s, -0.17 * H * h * s] } },
  /** 허리를 접는다: bow · bend · fold */
  fold: { bend: k => (_u, h, H) => { const s = hold(lag(k, h, 0.06)); return [0.24 * H * h * h * s, 0.2 * H * h * h * s] } },
  /** 좌우로 흔든다: wave · hug · chat · twin · balance */
  sway: { bend: k => (_u, h, H) => [0.085 * H * h ** 1.3 * Math.sin(TAU * lag(k, h, 0.12)), 0.012 * H * h * Math.cos(TAU * 2 * k)] },
  /** 온몸으로 당긴다 — 몸을 젖혔다가 한 뼘씩 간다: pull · drag · grab */
  tug: { fx: 'dust', hit: 0.55, bend: k => (_u, h, H) => { const s = stroke(lag(k, h, 0.05), 0.5); return [0.1 * H * h * s, 0.02 * H * h * Math.abs(s)] }, body: (k, n) => ({ x: 74 * (n - 1 + EASE.inOut(clamp((k - 0.3) / 0.4))) - 130 }) },
  /** 들어와서 지나가며 통통 튄다: ride · chase */
  travel: { fx: 'dust', hit: 0.2, body: (k, n, H) => ({ x: n === 1 ? lerp(-930, -120, EASE.out(k)) : n === 2 ? lerp(-120, 130, EASE.inOut(k)) : lerp(130, 0, EASE.inOut(k)), y: -0.035 * H * Math.abs(Math.sin(TAU * 2 * k)), r: 0.035 * Math.sin(TAU * 2 * k) }), bend: k => (_u, h, H) => [-0.03 * H * h * Math.sin(TAU * 2 * k), 0] },
  /** 데구루루 구른다 */
  roll: { pivot: 'middle', fx: 'dust', hit: 0.3, body: (k, n) => { const e = EASE.inOut(k), d = n === 2 ? -1 : 1, at = n === 1 ? [-300, 160] : n === 2 ? [160, -160] : [-160, 0]; return { x: lerp(at[0], at[1], e), r: d * TAU * e } } },
  /** 톡톡 두드린다: knock · shut · tap */
  knock: { hit: 0.18, bend: k => (u, h, H) => { const p = [0.12, 0.36, 0.6].reduce((a, at) => a + hump((k - at) / 0.16), 0); return [0.045 * H * h * p, 0.008 * H * h * p + (u > 0.15 ? 0.01 * H * Math.sin(k * 60) * p * h : 0)] } },
  /** 쏙 숨었다가 빼꼼: hide */
  peek: { bend: k => (u, h, H) => { const s = hold(k); return [0.03 * H * h * s * (u < 0 ? -1 : 0), 0.3 * H * h * h * s * (u < 0.05 ? 1 : 0.18)] } },
  /** 크게 젖혔다 던진다: throw */
  fling: { fx: 'dust', hit: 0.45, bend: k => (_u, h, H) => { const s = stroke(lag(k, h, 0.12), 0.85); return [0.2 * H * h ** 1.5 * s, 0.03 * H * h * Math.abs(s)] } },
  /** 웅크렸다 뛰어올라 쿵: leap · dive · slip · bounce */
  leap: { fx: 'dust', hit: 0.74, body: (k, _n, H) => { const c = hump(k / 0.24), a = hump((k - 0.2) / 0.55), l = hump((k - 0.73) / 0.2); return { y: -0.24 * H * a, sx: 1 + 0.12 * c - 0.07 * a + 0.12 * l, sy: 1 - 0.17 * c + 0.1 * a - 0.15 * l, r: -0.07 * hump((k - 0.2) / 0.3) + 0.06 * hump((k - 0.5) / 0.25) } } },
  /** 물에 떠 넘실댄다: float · asleep · fog · steam */
  float: { body: (k, _n, H) => ({ y: -0.05 * H * Math.sin(TAU * k), r: 0.05 * Math.sin(TAU * k + 0.8) }), bend: k => (u, h, H) => [0.02 * H * h * Math.sin(TAU * k - h * 2), 0.018 * H * Math.sin(TAU * k + u * 4)] },
  /** 매달려 흔들린다: swing */
  swing: { pivot: 'top', body: k => ({ r: 0.26 * Math.sin(TAU * k) }), bend: k => (_u, h, H) => [-0.05 * H * (1 - h) * Math.sin(TAU * k - 0.7) * Math.min(1, 8 * k * (1 - k)), 0] },
  /** 모양이 곧 뜻인 말: 커지고 · 작아지고 · 두꺼워지고 · 얇아지고 · 넓어지고 · 좁아진다. 셋째에는 그 모양으로 머문다 */
  grow: { fx: 'dust', hit: 0.4, body: (k, n) => { const e = (n === 3 ? EASE.back(clamp(k / 0.5)) : hold(k)) * 0.36; return { sx: 1 + e, sy: 1 + e } } },
  shrink: { body: (k, n) => { const e = (n === 3 ? EASE.back(clamp(k / 0.5)) : hold(k)) * 0.42; return { sx: 1 - e, sy: 1 - e } } },
  thick: { fx: 'dust', hit: 0.4, body: (k, n) => { const e = n === 3 ? EASE.back(clamp(k / 0.5)) : hold(k); return { sx: 1 - 0.04 * e, sy: 1 + 0.42 * e } } },
  thin: { body: (k, n) => { const e = n === 3 ? EASE.back(clamp(k / 0.5)) : hold(k); return { sx: 1 + 0.05 * e, sy: 1 - 0.5 * e } } },
  wide: { body: (k, n) => { const e = n === 3 ? EASE.back(clamp(k / 0.5)) : hold(k); return { sx: 1 + 0.34 * e, sy: 1 - 0.03 * e } } },
  narrow: { body: (k, n) => { const e = n === 3 ? EASE.back(clamp(k / 0.5)) : hold(k); return { sx: 1 - 0.42 * e, sy: 1 + 0.03 * e } } },
  /** 엎어 보아도 아무것도 나오지 않는다: empty */
  tip: { pivot: 'middle', body: (k, n) => ({ r: (n % 2 ? 1 : -1) * 2.35 * hold(k) + 0.05 * Math.sin(k * 70) * hump((k - 0.35) / 0.35), y: -70 * hump(k) }) },
} as const satisfies Record<string, Act>
export type PuppetAct = keyof typeof ACTS

const COLS = 9, ROWS = 11
/** 한쪽 끝을 투명하게 풀어 낸 그림. 끝이 정하지 않았으면 그대로 */
function soften(PIXI: SceneContext['PIXI'], t: Texture, side?: 'left' | 'top'): Texture {
  const el = side ? document.createElement('canvas') : null, c = el?.getContext('2d'); if (!el || !c) return t
  const { x, y, width: w, height: h } = t.frame, r = t.source.resolution; el.width = Math.round(w * r); el.height = Math.round(h * r); c.drawImage(t.source.resource as CanvasImageSource, x * r, y * r, w * r, h * r, 0, 0, el.width, el.height)
  const g = side === 'left' ? c.createLinearGradient(0, 0, el.width * 0.2, 0) : c.createLinearGradient(0, 0, 0, el.height * 0.2); g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(0.25, 'rgba(0,0,0,.9)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.globalCompositeOperation = 'destination-out'; c.fillStyle = g
  if (side === 'left') c.fillRect(0, 0, el.width * 0.2, el.height * 0.62); else c.fillRect(0, 0, el.width, el.height * 0.2)
  return new PIXI.Texture({ source: new PIXI.CanvasSource({ resource: el }) })
}

export function buildPuppetScene(ctx: SceneContext, io: ShellIO, input: { assets: PlaceAssets; word: string; picture: PictureRef; spec: PuppetSpec }): Promise<ShellHandle> {
  const A = inked(input.assets), PIXI = ctx.PIXI, FLOOR = 646, X = 880, spec = input.spec, act: Act = ACTS[spec.act], H = spec.h ?? 380
  return stageAct(ctx, io, { back: { kind: 'field', sky: A.sky, field: A.field }, pip: A.pip, sheet: A.home, height: 232, plays: THING_SEQUENCES, more: [input.picture.src] }, (d, sheet, tex) => {
    const tree = cutHome(PIXI, sheet), bits = makeBodyKit(PIXI, tex(A.pip)).sprite, t0 = soften(PIXI, pictureTexture(PIXI, tex(input.picture.src), input.picture), spec.fade), W = (t0.width / t0.height) * H, fit = Math.min(1, 540 / W), TW = W * fit, TH = H * fit
    const grove = (x: number, y: number, crown: 'crownA' | 'crownB' | 'pine', s: number): Container => { const box = new PIXI.Container(), stem = tree('trunk', 0.5, 1), top = tree(crown, 0.5, 1), k = crown === 'pine' ? 0.5 : 0.9; stem.scale.y *= k; top.y = crown === 'pine' ? -84 : -300 * k + 116; box.addChild(stem, top); box.position.set(x, y); box.scale.set(s); return box }
    const woods = [grove(66, 588, 'crownA', 0.62), grove(1214, 582, 'pine', 0.72)]
    const mesh = new PIXI.MeshPlane({ texture: t0, verticesX: COLS, verticesY: ROWS }), rest = Float32Array.from({ length: COLS * ROWS * 2 }, (_, i) => { const v = i >> 1; return i % 2 ? -TH * (1 - Math.floor(v / COLS) / (ROWS - 1)) : ((v % COLS) / (COLS - 1) - 0.5) * TW }), buffer = mesh.geometry.getBuffer('aPosition')
    const doll = new PIXI.Container(), turn = new PIXI.Container(), hang = act.pivot === 'top' ? -TH : act.pivot === 'middle' ? -TH / 2 : 0; turn.addChild(mesh); mesh.y = -hang; turn.y = hang; doll.addChild(turn); if (spec.flip) doll.scale.x = -1
    const shade = (w: number) => new PIXI.Graphics().ellipse(0, 0, w, 13).fill({ color: 0x2c4a1c, alpha: 0.27 }), under = shade(TW * 0.4), own = shade(52)
    d.world.addChild(...woods, under, own, d.pip.view, doll)
    let come = 0, k = 0, n = 0, joy = 0, look = 0
    const pose = (t: number) => {
      const idle = d.still ? 0 : 1, live = n > 0, b = live ? act.body?.(k, n, TH, t) ?? {} : {}, bend = live ? act.bend?.(k, n, t) : undefined, data = buffer.data as Float32Array
      for (let i = 0; i < COLS * ROWS; i++) {
        const x = rest[i * 2], y = rest[i * 2 + 1], h = -y / TH, u = x / TW; const m = bend ? bend(u, h, TH) : [0, 0]
        // 쉬는 동안에도 숨을 쉰다
        const breath = idle * Math.sin(t * 2.3) * 0.008 * TH; data[i * 2] = x * (1 - (0.35 * breath * h) / TH) + m[0]; data[i * 2 + 1] = y - breath * h + m[1]
      }
      buffer.update()
      const drop = 1 - EASE.back(come), bx = b.x ?? (spec.act === 'travel' && !live ? -930 : 0), by = b.y ?? 0
      doll.position.set(X + bx * (spec.flip ? -1 : 1), FLOOR + by - 620 * drop); turn.rotation = b.r ?? 0; turn.scale.set((b.sx ?? 1) * (1 + 0.1 * hump((come - 0.75) / 0.25)), (b.sy ?? 1) * (1 - 0.13 * hump((come - 0.75) / 0.25)))
      under.position.set(doll.x, FLOOR + 5); under.scale.set(Math.max(0.3, (b.sx ?? 1) * (1 + by / 420) * (1 - 0.6 * Math.abs(drop)))); under.alpha = clamp(come * 1.4) * Math.max(0.35, 1 + by / 300)
    }
    return {
      draw() {
        const t = d.clock(); d.breathe(joy); const P = d.pip, gaze = clamp((doll.x - 250) / 620)
        if (joy < 0.05) { P.joint('head').rotation += 0.05 * look + 0.03 * look * (d.still ? 0 : Math.sin(t * 3)); P.eyes(true, 9 * look * gaze, -4 * look, 1 + 0.06 * look) }
        P.view.position.set(250, FLOOR + 24 - (d.still ? 0 : 24 * joy * Math.abs(Math.sin(t * 6)))); own.position.set(250, FLOOR + 27); own.alpha = 1 - 0.35 * joy * Math.abs(Math.sin(t * 6)); pose(t)
        for (const [i, q] of woods.entries()) q.rotation = d.still ? 0 : 0.011 * Math.sin(t * 1.5 + i * 2)
      },
      perform(move, i, instant) {
        if (move === 'puppet.come') { if (spec.act === 'travel') { come = 1; return } d.over(instant, 0.62, v => { come = v }, EASE.linear); d.over(instant, 0.3, v => { look = v }); if (!instant) d.over(false, 0.01, v => { if (v >= 1) scatter(7, TW * 0.7) }, EASE.linear, 0.4) }
        else if (move === 'puppet.act') { come = 1; look = 1; n = i; let hit = false; d.over(instant, 0.94, v => { if (n !== i) return; k = v; if (!instant && act.fx === 'dust' && !hit && v >= (act.hit ?? 0.5)) { hit = true; scatter(6, TW * 0.5) } }, EASE.linear) }
        else if (move === 'puppet.cheer') d.over(instant, 0.25, v => { joy = v })
      },
    }
    function scatter(c: number, wide: number) { for (let i = 0; i < c; i++) { const s: Sprite = bits('dust'); s.scale.set(s.scale.x * (0.7 + 0.8 * d.rnd())); const o = (d.rnd() - 0.5) * wide; d.toss(s, doll.x + o, FLOOR + 2, o * 1.4, -70 - 80 * d.rnd(), 190, 0.7) } }
  })
}
