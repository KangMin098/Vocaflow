// apps/web/src/components/kids/papercut/motion/rig/buddy-rig.ts
// 섬의 친구(말벗)의 가벼운 틀 — 그림 한 장과 점 몇 개면 선다. 하는 일은 여섯: 쉬기 · 인사 · 기쁨 · 한마디 · 자람 · 놀람. 걷기 · 손짓 · 옷 입기는 없다(주인공의 일).
// 한 장의 그림에 그물을 씌워 등뼈를 따라 휘고, 숨 쉬고, 귀 · 꼬리 · 날개는 늦게 따라온다. 눈은 그물을 접어 깜박인다(따로 그린 눈이 없어도 된다).
// 서른이 저마다 관절을 가지면 그림도 점도 서른 벌이다. 여기서는 친구 하나에 그물 하나, 그리기 부름 하나.
import type { Container, Mesh, Texture } from 'pixi.js'
import type { SceneContext } from '../PixiStage'
import { arrive, beat, keepVolume, leap } from '../principles'
import type { AnyBuddy } from './sheet-buddy'
import { along, lookEye, Strand } from './bend'

type P2 = readonly [number, number]
export type BuddyArt = {
  sheet: string; /** 그림의 크기(화소) */ size: P2
  /** 발밑 가운데 · 정수리 · 두 눈(없으면 깜박이지 않는다) · 눈의 테두리(오른눈의) · 입 */
  pins: { sole: P2; crown: P2; 'eye-l'?: P2; 'eye-r'?: P2; 'eye-edge'?: P2; mouth?: P2 }
  /** 늦게 따라오는 곳: 뿌리 → 끝, 둘레의 폭, 무른 정도. wave 는 인사할 때 드는 쪽(손 · 날개 · 앞발) */
  soft?: readonly { root: P2; tip: P2; wide: number; soft: number; wave?: boolean }[]
  /** 그림이 보는 쪽: 1 오른쪽 · -1 왼쪽 · 없으면 정면 */ faces?: 1 | -1
  /** 감은 두 눈 한 조각(같은 묶음 안의 자리 · 그림에서의 자리). 눈이 큰 친구는 꼭 받는다: 접어 감으면 얼굴이 일그러진다 */ lids?: { frame: readonly [number, number, number, number]; at: P2 }
  grid: readonly [number, number]; cells: string
}
export const BUDDY_ACTS = ['rest', 'hello', 'joy', 'say', 'grow', 'wow'] as const
export type BuddyAct = (typeof BUDDY_ACTS)[number]
/** 한 번의 길이(초). 모두 2초 안 */
export const BUDDY_S: Readonly<Record<Exclude<BuddyAct, 'rest'>, number>> = { hello: 1.3, joy: 1.2, say: 1.6, grow: 1.9, wow: 0.9 }
export function checkBuddy(a: BuddyArt): string[] {
  const out: string[] = []; for (const n of ['sole', 'crown'] as const) if (!a.pins[n]) out.push(`점이 없다: ${n}`)
  if (a.pins['eye-l'] && (!a.pins['eye-r'] || !a.pins['eye-edge'])) out.push('눈의 점이 모자란다'); if (a.cells.length !== a.grid[0] * a.grid[1]) out.push('그물 칸이 맞지 않는다'); if ((a.soft?.length ?? 0) > 6) out.push('무른 곳은 여섯까지'); return out
}

/** 몸 전체의 놓임: 높이의 몫으로 잰다. 순수한 셈이라 검사가 한 칸씩 넘긴다 */
export type BuddyPose = { x: number; y: number; sx: number; sy: number; /** 등뼈가 휘는 만큼(머리 끝에서, 라디안) */ bend: number; /** 고개 끄덕임 */ nod: number; /** 드는 쪽을 든 만큼 */ lift: number; wag: number; /** 입을 벌린 만큼 */ mouth: number; shut: number }
export function buddyPose(act: BuddyAct, k: number, t: number, still = false): BuddyPose {
  const b = still ? 0 : Math.sin(t * 2.1), p: BuddyPose = { x: 0, y: 0, sx: 1 - 0.006 * b, sy: 1 + 0.012 * b, bend: still ? 0 : 0.018 * Math.sin(t * 1.3), nod: 0, lift: 0, wag: 0, mouth: 0, shut: 0 }
  if (act === 'rest' || k <= 0 || k >= 1) return p
  if (still) { if (act === 'hello') p.lift = 1; if (act === 'joy') p.mouth = 1; return p }
  const B = beat(k, 0.14, 0.8, 0.16), on = Math.max(0, B.on), press = keepVolume(1 - 0.08 * B.ready - 0.03 * B.settle); p.sy *= press.sy; p.sx *= press.sx
  if (act === 'hello') { const w = Math.sin(t * 12.5); p.lift = on; p.wag = 0.3 * w * on; p.bend += 0.09 * on - 0.08 * B.ready + 0.02 * w * on; p.x = 0.02 * on; p.mouth = 0.6 * on }
  else if (act === 'joy') { const a = leap(k, 0.2, 0.46), c = leap(k, 0.56, 0.78, 0.8); p.y = -(0.24 * a.air + 0.15 * c.air); p.sy *= a.sy * c.sy; p.sx *= a.sx * c.sx; p.lift = 0.7 * on; p.wag = 0.2 * Math.sin(t * 15) * on; p.mouth = on; p.shut = k > 0.24 && k < 0.84 ? 1 : 0; p.bend += 0.05 * Math.sin(k * 12) * on }
  else if (act === 'say') { p.bend += 0.05 * on + 0.03 * Math.sin(t * 5.2) * on; p.nod = 0.5 + 0.5 * Math.sin(t * 10.4); p.nod *= on; p.sy *= 1 + 0.018 * Math.sin(t * 15) * on }
  else if (act === 'wow') { const up = Math.max(0, Math.sin(Math.PI * Math.min(1, k * 2.2))) * (k < 0.4546 ? 1 : 0); p.sy *= 1 + 0.07 * up; p.sx *= 1 - 0.05 * up; p.y = -0.05 * up; p.bend -= 0.04 * on; p.mouth = 0.8 * on }
  else { // 자람: 숨을 들이쉬고(움츠림) → 쭉 펴며 → 새 몸에 내려앉는다. 그림은 부르는 쪽이 절반에서 바꾼다(become)
    const inn = Math.sin(Math.PI * Math.min(1, k / 0.36)) * (k < 0.36 ? 1 : 0), up = k > 0.3 ? arrive((k - 0.3) / 0.3) * (1 - Math.min(1, Math.max(0, (k - 0.64) / 0.3))) : 0, land = k > 0.78 ? Math.sin(Math.PI * (k - 0.78) / 0.22) : 0; const v = keepVolume(1 - 0.13 * inn + 0.1 * up - 0.07 * land); p.sy *= v.sy; p.sx *= v.sx; p.y = -0.08 * up; p.lift = 0.9 * up; p.shut = k > 0.08 && k < 0.6 ? 1 : 0; p.mouth = k > 0.66 ? 1 : 0; p.bend = 0.04 * inn }
  return p
}

export type BuddyRig = {
  /** 원점은 두 발 사이 땅 */ view: Container
  /** 하는 일과 그 0 → 1. 쉬기는 k 를 보지 않는다 */ act: (a: BuddyAct, k: number) => void
  /** 한 장: 스프링과 숨이 한 칸 간다. talk = 지금 소리가 나는가(한마디) */ tick: (dt: number, talk?: boolean) => void
  look: (dx: number, dy: number) => void
  /** 누구를 볼 때: 1 오른쪽 · -1 왼쪽. 정면 그림은 뒤집지 않는다 */ toward: (d: 1 | -1) => void
  /** 자란 모습으로. 두 그림의 키가 달라도 발 자리는 같다. tall = 그 모습의 키(배) */ become: (art: AnyBuddy, sheet: Texture, tall?: number) => void
  points: () => number
}
/** h = 정수리까지의 키(장면 단위) */
export function buddyRig(PIXI: SceneContext['PIXI'], art0: BuddyArt, sheet0: Texture, h: number, still = false): BuddyRig {
  const view = new PIXI.Container(), skin = new PIXI.Container(); view.addChild(skin); let facing = 0 as 0 | 1 | -1, flip = 1
  const setSide = () => { flip = facing && art.faces && facing !== art.faces ? -1 : 1; skin.scale.x = flip }
  let art = art0, mesh: Mesh | null = null, lids: { mesh: Mesh; rest: Float32Array; pos: Float32Array } | null = null, pos = new Float32Array(0), rest = new Float32Array(0), k = 1, tall = 1, t = 0, open = 0, shut = 0, act: BuddyAct = 'rest', at = 0, n = 0, first = true
  type Soft = { sim: Strand; root: P2; a: number; own: Float32Array; /** 꼭짓점마다 따르는 몫 */ w: Float32Array; wave: boolean }
  let softs: Soft[] = [], eyes: { l: P2; r: P2; edge: number } | null = null, mouth: P2 | null = null; const gaze = { x: 0, y: 0, tx: 0, ty: 0 }, was = { x: 0, y: 0, on: false }, one = new Float32Array(2)
  const sew = (a: BuddyArt, sheet: Texture) => {
    mesh?.destroy(); lids?.mesh.destroy(); lids = null; art = a; const S = a.pins.sole, high = Math.max(1, S[1] - a.pins.crown[1]); k = (h * tall) / high; const at_ = (p: P2): P2 => [(p[0] - S[0]) * k, (p[1] - S[1]) * k], [nx, ny] = a.grid; n = (nx + 1) * (ny + 1); rest = new Float32Array(n * 2); const uv = new Float32Array(n * 2), idx: number[] = []
    for (let j = 0, i2 = 0; j <= ny; j++) for (let i = 0; i <= nx; i++, i2 += 2) { uv[i2] = ((i / nx) * a.size[0]) / sheet.source.width; uv[i2 + 1] = ((j / ny) * a.size[1]) / sheet.source.height; const p = at_([(a.size[0] * i) / nx, (a.size[1] * j) / ny]); rest[i2] = p[0]; rest[i2 + 1] = p[1] }
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) if (a.cells[j * nx + i] === '1') { const q = j * (nx + 1) + i; idx.push(q, q + 1, q + nx + 1, q + 1, q + nx + 2, q + nx + 1) }
    pos = new Float32Array(rest); mesh = new PIXI.Mesh({ geometry: new PIXI.MeshGeometry({ positions: pos, uvs: uv, indices: new Uint32Array(idx) }), texture: sheet }); skin.addChild(mesh); setSide()
    if (a.lids) { const [fx, fy, fw, fh] = a.lids.frame, r2 = new Float32Array(54), u2 = new Float32Array(54), id: number[] = []; for (let j = 0, q = 0; j < 3; j++) for (let i = 0; i < 9; i++, q += 2) { const p = at_([a.lids.at[0] + (fw * i) / 8, a.lids.at[1] + (fh * j) / 2]); r2[q] = p[0]; r2[q + 1] = p[1]; u2[q] = (fx + (fw * i) / 8) / sheet.source.width; u2[q + 1] = (fy + (fh * j) / 2) / sheet.source.height; if (i < 8 && j < 2) { const v = j * 9 + i; id.push(v, v + 1, v + 9, v + 1, v + 10, v + 9) } }
      const p2 = new Float32Array(r2); lids = { rest: r2, pos: p2, mesh: new PIXI.Mesh({ geometry: new PIXI.MeshGeometry({ positions: p2, uvs: u2, indices: new Uint32Array(id) }), texture: sheet }) }; lids.mesh.visible = false; skin.addChild(lids.mesh) }
    const P = a.pins; eyes = P['eye-l'] && P['eye-r'] && P['eye-edge'] ? { l: at_(P['eye-l']), r: at_(P['eye-r']), edge: Math.hypot(P['eye-edge'][0] - P['eye-r'][0], P['eye-edge'][1] - P['eye-r'][1]) * k } : null; mouth = P.mouth ? at_(P.mouth) : null
    softs = (a.soft ?? []).map(s => {
      const r = at_(s.root), e = at_(s.tip), len = Math.hypot(e[0] - r[0], e[1] - r[1]), own = new Float32Array(n * 2), w = new Float32Array(n), wide = s.wide * k
      for (let i = 0; i < n; i++) { const q = along([r, e], rest[i * 2], rest[i * 2 + 1]); own[i * 2] = q.s; own[i * 2 + 1] = q.n; const side = 1 - Math.max(0, Math.abs(q.n) - wide * 0.7) / (wide * 0.5), start = Math.min(1, Math.max(0, q.s / 0.35)), end = q.s > 1.8 ? 0 : 1; w[i] = Math.max(0, Math.min(1, side)) * start * start * (3 - 2 * start) * end }
      return { sim: new Strand(len, s.soft), root: r, a: Math.atan2(e[1] - r[1], e[0] - r[0]), own, w, wave: !!s.wave }
    }); first = true
  }
  sew(art0, sheet0)
  const draw = (dt: number, talk: boolean) => {
    if (!mesh) return
    const p = buddyPose(act, at, t, still), H = h * tall; if (act === 'say') p.mouth = talk ? 0.35 + 0.65 * Math.abs(Math.sin(t * 13)) : 0
    open += dt; const blink = !still && open > 3.6 ? (open < 3.74 ? 1 : 0) : 0; if (open > 3.8) open = 0; const want = Math.max(p.shut, blink); shut = still || first ? p.shut : shut + Math.max(-0.26, Math.min(0.3, want - shut)); gaze.x += (gaze.tx - gaze.x) * (first ? 1 : 0.3); gaze.y += (gaze.ty - gaze.y) * (first ? 1 : 0.3)
    const ox = p.x * H, oy = p.y * H
    /** 등뼈를 따라 휜 자리: 땅은 그대로, 위로 갈수록 더 */
    const spine = (x: number, y: number, o: Float32Array) => { const v = Math.max(0, -y / H), a = p.bend * v * v + 0.05 * p.nod * Math.max(0, v - 0.45), Y = y * p.sy, X = x * p.sx, r = -Y; o[0] = ox + X * Math.cos(a) + r * Math.sin(a * 0.72); o[1] = oy - r * Math.cos(a * 0.72) + X * Math.sin(a) }
    const mx = was.on ? (view.x - was.x) * flip : 0, my = was.on ? view.y - was.y : 0; was.x = view.x; was.y = view.y; was.on = true
    for (const s of softs) { spine(s.root[0], s.root[1], one); const x = one[0], y = one[1], up = s.wave ? wrapUp(s.a) * 0.9 * p.lift + p.wag * Math.sign(s.root[0] || 1) : 0.1 * p.wag, a = s.a + up + p.bend * 0.6; if (first || still) s.sim.settle(x, y, a); else { s.sim.carry(mx, my); s.sim.step(x, y, a + 0.05 * Math.sin(t * 1.9 + s.root[0]), dt) } s.sim.ready() }
    for (let i = 0; i < n; i++) {
      let x = rest[i * 2], y = rest[i * 2 + 1]; const y0 = y, x0 = x
      if (eyes) { const e = Math.hypot(x - eyes.l[0], y - eyes.l[1]) < Math.hypot(x - eyes.r[0], y - eyes.r[1]) ? eyes.l : eyes.r; if (Math.hypot(x - e[0], y - e[1]) < eyes.edge * 1.7) [x, y] = lookEye(x, y, e[0], e[1], eyes.edge, gaze.x, gaze.y, 0); const d = Math.hypot(x0 - e[0], (y0 - e[1]) * 0.9) / (eyes.edge * 1.35); if (d < 1 && shut > 0 && !lids) { const w = (1 - d * d) ** 1.2, line = e[1] + eyes.edge * 0.3; y += (line - y) * 0.9 * shut * Math.min(1, w * 2.2) } }
      if (mouth && p.mouth > 0) { const d = Math.hypot(x0 - mouth[0], (y0 - mouth[1]) * 1.2) / (H * 0.085); if (d < 1 && y0 > mouth[1]) y += H * 0.018 * p.mouth * (1 - d * d) } // 턱이 내려간다
      spine(x, y, one); let X = one[0], Y = one[1]
      for (const s of softs) { const w = s.w[i]; if (w <= 0) continue; s.sim.at(s.own[i * 2], s.own[i * 2 + 1], one, 0); X += (one[0] - X) * w; Y += (one[1] - Y) * w }
      pos[i * 2] = X; pos[i * 2 + 1] = Y
    }
    if (lids) { lids.mesh.visible = shut > 0.45; if (lids.mesh.visible) { for (let i = 0; i < lids.rest.length; i += 2) { spine(lids.rest[i], lids.rest[i + 1], one); lids.pos[i] = one[0]; lids.pos[i + 1] = one[1] } lids.mesh.geometry.getBuffer('aPosition').update() } }
    mesh.geometry.getBuffer('aPosition').update(); first = false
  }
  /** 든다 = 그 끝이 위로 가는 쪽으로 돈다 */
  const wrapUp = (a: number) => { const d = Math.atan2(Math.sin(-Math.PI / 2 - a), Math.cos(-Math.PI / 2 - a)); return Math.max(-1.3, Math.min(1.3, d)) }
  draw(0, false)
  return { view, points: () => n, act(a, v) { act = a; at = v }, look(dx, dy) { gaze.tx = dx * flip; gaze.ty = dy }, toward(d) { facing = d; setSide(); first = true }, tick(dt, talk = false) { t += dt; draw(Math.min(dt, 0.05), talk) }, become(a, s, z = 1) { if ('friend' in a) return; tall = z; sew(a, s); draw(0, false) } }
}
