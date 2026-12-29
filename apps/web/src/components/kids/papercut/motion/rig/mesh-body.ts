// apps/web/src/components/kids/papercut/motion/rig/mesh-body.ts
// 그물 살 — 층 그림(layered-art)을 보이지 않는 관절(pip-rig) 위에 입힌다. 장면은 지금처럼 관절만 돌리고, 살은 그릴 때 그 관절을 읽어 휜다.
// 팔다리: 두 마디를 둥글게 지나는 선을 따라 휜다 · 얼굴: 둥근 겉면을 따라 돈다 · 귀 · 꼬리 · 옷자락: 스프링으로 늦게 온다 · 숨 · 눈 깜박임 · 시선은 스스로 한다.
// 살은 제 관절 안에 들어가므로 지닌 것 · 지은 것 · 손에 든 것과의 앞뒤가 조각일 때와 같다.
import type { Container, Mesh, Texture } from 'pixi.js'
import type { SceneContext } from '../PixiStage'
import { clothOf } from '../craft/cloth'
import { frameData, type Body } from '../grow/stages'
import { along, breathe, Curve, wrap, lookEye, Strand, turnFace } from './bend'
import { FACE_DEPTH, layerFor, type LayeredArt } from './layered-art'

type P2 = readonly [number, number]
type Side = 'l' | 'r'
const SIDES = ['l', 'r'] as const
/** 표정과 시선. pip-rig 의 eyes · mouth · face · turn 이 채운다 */
export type SkinMood = { open: boolean; happy: boolean; half: boolean; dx: number; dy: number; size: number; mouth: 'smile' | 'open' | 'small' | 'sad' | null; lift: number; tilt: number; skew: number; turn: number }
export type MeshBody = {
  /** 장면이 한 장을 시작할 때(reset). 다음 그리기에서 스프링과 숨이 한 칸 간다 */ tick: () => void
  mood: (m: SkinMood) => void
  hand: (s: Side, shape: 'open' | 'point' | 'fist' | 'soft' | null) => void
  /** 모자를 쓴 때 · 받은 망토를 두른 때 */ wear: (hat: boolean, cape: boolean) => void
  /** 앉을 때 긴 옷자락을 접는다 */ tuck: (v: number) => void
  /** 말로 지은 색을 윗옷에 물들인다. null 이면 벗는다 */ cloth: (color: number | null) => void
  /** 지금 자세로 살을 맞춘다(그리기 직전에 저절로 불린다) */ fit: () => void
  /** 그물의 점 수(측정) */ points: number
  /** 자세 그림을 넘기는 길에서만: 장면이 뜻하는 자세(책 읽기처럼 관절만으로 알 수 없는 것) */ act?: (name: string | null) => boolean; /** 가는 거리에 맞춰 발을 바꾸는 살인가 */ treads?: boolean
  /** 자세 그림을 넘기는 길에서만: 그 손이 그림에서 있는 자리(root 의 좌표). 손에 든 것 · 돋보기가 따라간다 */ handAt?: (s: Side) => { x: number; y: number } | null
  /** 자세 그림을 넘기는 길에서만: 굿즈를 달거나 뗀다 */ goods?: () => void
  destroy: () => void
}
type Rig = { root: Container; view: Container; joint: (n: string) => Container; /** 단계 1 의 판에서 그 관절의 자리 */ base: (n: string) => readonly number[]; body: Body; still: boolean }
/** a b c d x y — 관절의 놓임. 기울임(skew)까지 */
type M = [number, number, number, number, number, number]
const local = (c: Container): M => { const r = c.rotation, k = c.skew, s = c.scale, p = c.position; return [Math.cos(r + k.y) * s.x, Math.sin(r + k.y) * s.x, -Math.sin(r - k.x) * s.y, Math.cos(r - k.x) * s.y, p.x, p.y] }
const times = (m: M, n: M): M => [m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1], m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3], m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5]]
const put = (m: M, x: number, y: number) => ({ x: m[0] * x + m[2] * y + m[4], y: m[1] * x + m[3] * y + m[5] })
const back = (m: M): M => { const d = m[0] * m[3] - m[1] * m[2] || 1e-6; return [m[3] / d, -m[1] / d, -m[2] / d, m[0] / d, (m[2] * m[5] - m[3] * m[4]) / d, (m[1] * m[4] - m[0] * m[5]) / d] }
const HAND1 = { l: [714, 1346], r: [1214, 1344] } as const, EYES1 = [966, 735] as const, HEAD1 = [966, 1024] as const, GROUND = 1800, DT = 1 / 60
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))

export function meshBody(PIXI: SceneContext['PIXI'], art: LayeredArt, sheet: Texture, rig: Rig): MeshBody {
  const pin = (n: string): P2 => art.pins[n], S = frameData(rig.body), spotOf = (n: string): readonly number[] => S?.joint[n] ?? rig.base(n)
  let points = 0, awake = false, first = true, clock = 0, openFor = 0, shut = 0, bow = 0, bowV = 0, wasB = 0, hatted = false, caped = false, tucked = 1, chew = 1, dirty = true
  const now: SkinMood = { open: true, happy: false, half: false, dx: 0, dy: 0, size: 1, mouth: 'smile', lift: 0, tilt: 0, skew: 0, turn: 0 }, eye = { x: 0, y: 0 }, lock = { x: 0, y: 0, vx: 0, vy: 0, a: 0 }, was = { x: 0, y: 0, on: false }, shapes: Record<Side, string> = { l: 'hand-l', r: 'hand-r' }
  let mouthWas = '', seen = ''
  type Skin = { name: string; mesh: Mesh; pos: Float32Array; /** 판 위의 처음 자리 */ rest: Float32Array; go: () => void }
  const skins: Skin[] = [], dyed: { mesh: Mesh; tex: Texture }[] = []
  const sew = (name: string, host: Container, z: number): Skin | null => {
    const l = art.layers[name]; if (!l) return null
    const [nx, ny] = l.grid, N = (nx + 1) * (ny + 1), rest = new Float32Array(N * 2), uv = new Float32Array(N * 2), idx: number[] = [], [fx, fy, fw, fh] = l.frame, W = sheet.source.width, H = sheet.source.height
    for (let j = 0, k = 0; j <= ny; j++) for (let i = 0; i <= nx; i++, k += 2) { rest[k] = l.at[0] + (l.size[0] * i) / nx; rest[k + 1] = l.at[1] + (l.size[1] * j) / ny; uv[k] = (fx + (fw * i) / nx) / W; uv[k + 1] = (fy + (fh * j) / ny) / H }
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) if (l.cells[j * nx + i] === '1') { const a = j * (nx + 1) + i; idx.push(a, a + 1, a + nx + 1, a + 1, a + nx + 2, a + nx + 1) }
    const pos = new Float32Array(rest), mesh = new PIXI.Mesh({ geometry: new PIXI.MeshGeometry({ positions: pos, uvs: uv, indices: new Uint32Array(idx) }), texture: new PIXI.Texture({ source: sheet.source }) })
    mesh.label = 'own'; mesh.zIndex = z; host.addChild(mesh); points += N; const s: Skin = { name, mesh, pos, rest, go: () => undefined }; skins.push(s); return s
  }
  const send = (s: Skin) => { s.mesh.geometry.getBuffer('aPosition').update() }
  /** 처음 자리마다 한 번 셈해 둔다 */
  const each = (s: Skin, f: (x: number, y: number, k: number) => void) => { for (let k = 0; k < s.rest.length; k += 2) f(s.rest[k], s.rest[k + 1], k) }
  const twin = <T extends { mesh: Mesh }>(list: (T | null)[]) => list.filter((v): v is T => !!v)

  // ── 판 → 관절의 자리. 머리는 두 눈과 목을, 몸은 어깨 너비와 엉덩이 · 목을 맞춘다 ──
  const eyes: P2 = [(pin('eye-l')[0] + pin('eye-r')[0]) / 2, (pin('eye-l')[1] + pin('eye-r')[1]) / 2], kh = (HEAD1[1] - EYES1[1]) / Math.max(1, pin('neck')[1] - eyes[1]), headAt = (x: number, y: number): [number, number] => [(x - eyes[0]) * kh + EYES1[0] - HEAD1[0], (y - eyes[1]) * kh + EYES1[1] - HEAD1[1]]
  const bodyJ = spotOf('body'), neckY = spotOf('head')[1], ky = (bodyJ[1] - neckY) / Math.max(1, pin('hip')[1] - pin('neck')[1]), wide = (spotOf('arm-upper-r')[0] - spotOf('arm-upper-l')[0]) / Math.max(1, pin('shoulder-r')[0] - pin('shoulder-l')[0]), kx = clamp(wide, ky * 0.75, ky * 1.3), midX = (pin('shoulder-l')[0] + pin('shoulder-r')[0]) / 2
  const bodyAt = (x: number, y: number): [number, number] => [(x - midX) * kx + (spotOf('arm-upper-l')[0] + spotOf('arm-upper-r')[0]) / 2 - bodyJ[0], (y - pin('hip')[1]) * ky]

  // ── 몸통 ──
  const J = rig.joint, trunk = sew('body', J('body'), 0)
  if (trunk) { const at = new Float32Array(trunk.rest.length), v = new Float32Array(trunk.rest.length / 2), tall = bodyJ[1] - neckY; each(trunk, (x, y, k) => { const p = bodyAt(x, y); at[k] = p[0]; at[k + 1] = p[1]; v[k / 2] = -p[1] / tall }); trunk.go = () => { const b = rig.still ? 0 : Math.sin(clock * 2.1); for (let k = 0; k < at.length; k += 2) { trunk.pos[k] = breathe(at[k], v[k / 2], bow, b); trunk.pos[k + 1] = at[k + 1] - 3 * b * clamp(v[k / 2], 0, 1) } } }

  // ── 팔다리: 한 장이 두 마디를 지난다. 손 · 발은 끝 마디에 붙는다 ──
  const hands: Record<Side, Skin[]> = { l: [], r: [] }
  const limb = (kind: 'arm' | 'leg', s: Side) => {
    const upper = J(`${kind}-upper-${s}`), lower = J(`${kind}-lower-${s}`), pins = kind === 'arm' ? [pin(`shoulder-${s}`), pin(`elbow-${s}`), pin(`wrist-${s}`)] : [pin(`thigh-${s}`), pin(`knee-${s}`), pin(`ankle-${s}`)], skin = sew(`${kind}-${s}`, upper, 0), lj = spotOf(`${kind}-lower-${s}`)
    // 끝: 팔은 손 가운데에서 손 길이의 반을 뺀 곳, 다리는 땅에서 발 높이를 뺀 곳
    const foot = kind === 'leg' ? (pin(`sole-${s}`)[1] - pin(`ankle-${s}`)[1]) * kx : 0, hand = kind === 'arm' ? (S?.hand[s] ?? HAND1[s]) : [lj[0], GROUND], ex = hand[0] - lj[0], ey = hand[1] - lj[1], el = Math.hypot(ex, ey) || 1, cut = kind === 'arm' ? 1 - (24 * kx) / el : 1 - foot / el, end = { x: ex * cut, y: ey * cut }, aim = Math.atan2(end.y, end.x)
    const curve = new Curve(), sn = skin ? new Float32Array(skin.rest.length) : null
    if (skin && sn) each(skin, (x, y, k) => { const q = along(pins, x, y); sn[k] = q.s; sn[k + 1] = q.n * kx })
    const length = Math.hypot(pins[1][0] - pins[0][0], pins[1][1] - pins[0][1]) + Math.hypot(pins[2][0] - pins[1][0], pins[2][1] - pins[1][1])
    if (skin && sn) skin.go = () => { const m = local(lower); curve.set({ x: 0, y: 0 }, { x: m[4], y: m[5] }, put(m, end.x, end.y), 0.62); const thick = clamp(Math.sqrt((length * ky) / curve.length), 0.86, 1.12); for (let k = 0; k < sn.length; k += 2) curve.at(sn[k], sn[k + 1] * thick, skin.pos, k) }
    // 손 · 발: 그림의 마디 방향을 뼈의 마디 방향에 맞춰 돌려 붙인다
    const drawnAim = Math.atan2(pins[2][1] - pins[1][1], pins[2][0] - pins[1][0]), turn = kind === 'arm' ? aim - drawnAim : 0, c = Math.cos(turn) * kx, d = Math.sin(turn) * kx
    const tip = (name: string) => { const t = sew(name, lower, 1); if (!t) return null; each(t, (x, y, k) => { const X = x - pins[2][0], Y = y - pins[2][1]; t.pos[k] = end.x + X * c - Y * d; t.pos[k + 1] = end.y + X * d + Y * c }); send(t); return t }
    if (kind === 'arm') { for (const n of [`hand-${s}`, `hand-open-${s}`, `hand-point-${s}`, `hand-fist-${s}`, `hand-soft-${s}`]) if (art.layers[n]) hands[s].push(tip(n)!) } else tip(`foot-${s}`)
  }
  for (const s of SIDES) { limb('leg', s); limb('arm', s) }

  // ── 얼굴: 둥근 머리의 겉면 ──
  const K = art.skull, tall = ((K.bottom - K.top) / 2) * kh, midY = (K.top + K.bottom) / 2, [cx, cy] = headAt(K.mid, midY), half = (y: number) => { const f = clamp((y - K.top) / Math.max(1, K.bottom - K.top), 0, 1) * (K.half.length - 1), i = Math.min(K.half.length - 2, f | 0); return (K.half[i] + (K.half[i + 1] - K.half[i]) * (f - i)) * kh }, broad = Math.max(...K.half) * kh
  const yaw = () => 0.42 * now.turn, pitch = () => clamp(eye.y / 60, -0.24, 0.24), er = Math.hypot(pin('eye-edge')[0] - pin('eye-r')[0], pin('eye-edge')[1] - pin('eye-r')[1]) * kh, eyeAt = SIDES.map(s => headAt(...pin(`eye-${s}`)))
  // 머리 그림에 무늬(주둥이 · 볼)가 함께 그려져 있어도 눈 · 코 · 입과 같이 돈다. 테두리와 털끝은 그대로다
  const skull = sew('head', J('head'), 0); if (skull) { const at = new Float32Array(skull.rest.length), hw = new Float32Array(skull.rest.length / 2); each(skull, (x, y, k) => { const p = headAt(x, y); at[k] = p[0]; at[k + 1] = p[1]; hw[k / 2] = half(y) }); const G = art.swing, sw = G ? new Float32Array(at.length / 2) : null
    if (G && sw) each(skull, (x, y, k) => { const d = Math.hypot((x - G[0]) / G[2], (y - G[1]) / G[3]), v = clamp((d - 1) / 0.75, 0, 1), top = clamp((y - (G[1] - G[3] * 0.95)) / (G[3] * 0.5), 0, 1); sw[k / 2] = v * v * (3 - 2 * v) * top })
    skull.go = () => { const w = yaw(), q = pitch(); for (let k = 0; k < at.length; k += 2) { const p = turnFace(at[k] - cx, at[k + 1] - cy, hw[k / 2], tall, 0, w, q); skull.pos[k] = p[0] + cx + w * broad * 0.05; skull.pos[k + 1] = p[1] + cy + q * broad * 0.05; if (sw) { const v = sw[k / 2]; skull.pos[k] += lock.x * v; skull.pos[k + 1] += lock.y * v + 0.12 * lock.x * v * Math.sign(at[k] - cx) } } } }
  const Z: Record<string, number> = { mask: 0.1, bangs: 1.65, 'mouth-smile': 1.4, 'mouth-open': 1.4, 'mouth-small': 1.4, 'mouth-sad': 1.4, nose: 1.6, 'eyes-open': 1.5, 'eyes-closed': 1.5, 'eyes-happy': 1.5, 'brow-l': 1.7, 'brow-r': 1.7, brim: 5 }
  for (const [name, flat] of Object.entries(FACE_DEPTH)) {
    const up = art.depth?.[name] ?? flat
    const s = sew(name, J('head'), Z[name] ?? 1.5); if (!s) continue
    const isEye = name === 'eyes-open', side = name === 'brow-l' ? -1 : name === 'brow-r' ? 1 : 0, mouth = name.startsWith('mouth'), centre = side ? headAt(...pin(side < 0 ? 'eye-l' : 'eye-r')) : null, my = headAt(...pin('mouth'))[1]
    const at = new Float32Array(s.rest.length), hw = new Float32Array(s.rest.length / 2); each(s, (x, y, k) => { const p = headAt(x, y); at[k] = p[0]; at[k + 1] = p[1]; hw[k / 2] = half(y) })
    const depth = name === 'nose' ? (y: number) => { const v = clamp((y - at[1]) / Math.max(1, at[at.length - 1] - at[1]), 0, 1); return broad * up * v * v * (3 - 2 * v) } : () => broad * up
    s.go = () => {
      const w = yaw(), q = pitch(), size = isEye || name === 'eyes-closed' || name === 'eyes-happy' ? now.size : 1
      for (let k = 0; k < at.length; k += 2) {
        let x = at[k], y = at[k + 1]
        if (size !== 1) { const e = eyeAt[x < cx ? 0 : 1]; x = e[0] + (x - e[0]) * size; y = e[1] + (y - e[1]) * size }
        if (isEye) { const e = eyeAt[x < cx ? 0 : 1]; [x, y] = lookEye(x, y, e[0], e[1], er * size, eye.x, eye.y, Math.max(shut, now.half ? 0.42 : 0)) }
        if (centre) { const t = now.tilt * side; const X = x - centre[0], Y = y - centre[1]; x = centre[0] + X - Y * t * 0.2; y = centre[1] + Y + X * t + now.lift + (side < 0 ? now.skew : -0.4 * now.skew) }
        if (mouth) y = my + (y - my) * chew
        const p = turnFace(x - cx, y - cy, hw[k / 2], tall, depth(y), w, q); s.pos[k] = p[0] + cx + w * broad * 0.05; s.pos[k + 1] = p[1] + cy + q * broad * 0.05
      }
    }
  }

  // ── 가닥: 뿌리를 늦게 따라온다. 셈은 판(root)에서 하고 제 관절의 자리로 되돌린다 ──
  const strands = Object.entries(art.strands).flatMap(([name, d]) => {
    const s = sew(name, J(d.behind ? 'body' : d.on), d.z), at = d.on === 'head' ? headAt : bodyAt, k = d.on === 'head' ? kh : kx; if (!s) return []
    const a = at(...pin(`${name}-root`)), b = at(...pin(`${name}-tip`)), r: XYA = { x: a[0], y: a[1], a: Math.atan2(b[1] - a[1], b[0] - a[0]) }, len = Math.hypot(b[0] - a[0], b[1] - a[1]), line = [pin(`${name}-root`), pin(`${name}-tip`)], sn = new Float32Array(s.rest.length)
    each(s, (x, y, i) => { const q = along(line, x, y); sn[i] = q.s; sn[i + 1] = q.n * k })
    return [{ s, d, r, sn, sim: new Strand(len, d.soft, d.joints ?? 3) }]
  })
  type XYA = { x: number; y: number; a: number }
  const flutter = (go: boolean) => {
    const mb = local(J('body')), mh = times(mb, local(J('head'))), mv = local(rig.view), mr = local(rig.root), out = back(times([mv[0], mv[1], mv[2], mv[3], 0, 0], [mr[0], mr[1], mr[2], mr[3], 0, 0])), mx = was.on ? clamp(rig.view.x - was.x, -60, 60) : 0, my = was.on ? clamp(rig.view.y - was.y, -60, 60) : 0, moved = put(out, mx, my)
    if (go) { was.x = rig.view.x; was.y = rig.view.y; was.on = true }
    // 머리털 끝: 고개가 돌고 몸이 옮은 만큼 늦게 온다
    if (go && art.swing) { const a = Math.atan2(mh[1], mh[0]), da = first ? 0 : clamp(a - lock.a, -0.2, 0.2), h = Math.hypot(mh[0], mh[1]) || 1; lock.a = a; if (first || rig.still) { lock.x = lock.y = lock.vx = lock.vy = 0 } else { lock.vx += (-lock.x * 120 - lock.vx * 9) * DT - (moved.x / h) * 9 + da * 2600; lock.vy += (-lock.y * 150 - lock.vy * 10) * DT - (moved.y / h) * 9; lock.x = clamp(lock.x + lock.vx * DT, -46, 46); lock.y = clamp(lock.y + lock.vy * DT, -40, 40) } }
    for (const t of strands) {
      const m = t.d.on === 'head' ? mh : mb, k = Math.hypot(m[0], m[1]), inHead = t.d.on === 'head', w = inHead ? yaw() : 0, x = inHead ? cx + (t.r.x - cx) * (1 - 0.16 * Math.abs(now.turn)) + (t.d.z < 0 ? -1 : 0.4) * Math.sin(w) * broad * 0.26 : t.r.x + bow * 0.3, root = put(m, x, t.r.y), extra = t.d.with ? J(t.d.with).rotation : 0, a = t.r.a + extra, held = Math.atan2(m[1] * Math.cos(a) + m[3] * Math.sin(a), m[0] * Math.cos(a) + m[2] * Math.sin(a)), dir = t.d.hang ? held + wrap(t.r.a - Math.atan2(mv[1], mv[0]) - held) * t.d.hang : held, long = t.d.cape || t.d.soft > 0.8 ? k * tucked : k
      if (first || rig.still) t.sim.settle(root.x, root.y, dir, long); else if (go) { t.sim.carry(moved.x, moved.y); t.sim.step(root.x, root.y, dir + (rig.still ? 0 : 0.03 * Math.sin(clock * 1.7 + t.r.x)), DT, long) }
      t.sim.ready(); const inv = back(t.d.behind ? mb : m), p = t.s.pos; for (let i = 0; i < t.sn.length; i += 2) { t.sim.at(t.sn[i], t.sn[i + 1] * k, p, i); const X = p[i], Y = p[i + 1]; p[i] = inv[0] * X + inv[2] * Y + inv[4]; p[i + 1] = inv[1] * X + inv[3] * Y + inv[5] }
      t.s.mesh.visible = !(t.d.hat && hatted) && !(t.d.cape && caped); if (t.s.mesh.visible) send(t.s)
    }
  }

  const faceSkins = skins.filter(s => s.name === 'head' || s.name in FACE_DEPTH), limbs = twin(skins.filter(s => /^(arm|leg)-[lr]$/.test(s.name)))
  const fit = () => {
    const go = awake || first; if (!go && !dirty) return
    awake = false; dirty = false
    if (go && !rig.still) clock += DT
    // 숨과 허리: 몸이 돌면 배가 한 박자 늦게 온다
    const b = J('body').rotation + rig.view.rotation; if (go) { const by = first ? 0 : clamp(b - wasB, -0.3, 0.3); wasB = b; if (rig.still || first) { bow = 0; bowV = 0 } else { bowV += (-bow * 150 - bowV * 14) * DT - by * 900; bow = clamp(bow + bowV * DT, -46, 46) } }
    // 시선은 부드럽게 옮고, 눈은 네 장에 걸쳐 감긴다. 장면이 오래 깜박이지 않으면 스스로 깜박인다
    const snap = first || rig.still; openFor = now.open && !now.happy ? openFor + (go ? DT : 0) : 0; const own = !rig.still && openFor > 5.2 ? Math.min(1, (openFor - 5.2) / 0.08) * (openFor < 5.34 ? 1 : 0) : 0; if (openFor > 5.42) openFor = 0
    const wantShut = !now.open || now.happy ? 1 : own; shut = snap ? wantShut : shut + clamp(wantShut - shut, -0.26, 0.3); const ex = now.dx * 1.1 + 6 * now.turn, ey = now.dy * 1.1; eye.x = snap ? ex : eye.x + (ex - eye.x) * 0.34; eye.y = snap ? ey : eye.y + (ey - eye.y) * 0.34
    // 얼굴은 무언가 바뀐 때만 다시 셈한다
    const mark = `${(eye.x * 4) | 0},${(eye.y * 4) | 0},${(shut * 20) | 0},${now.turn.toFixed(3)},${now.size},${now.lift},${now.tilt},${now.skew},${now.half},${now.mouth},${(chew * 30) | 0},${(lock.x * 3) | 0},${(lock.y * 3) | 0}`, moved = mark !== seen; seen = mark
    const closed = shut > 0.8, eyesUse = closed ? layerFor(art, now.happy ? 'eyes-happy' : 'eyes-closed') : 'eyes-open', mouthUse = now.mouth && layerFor(art, `mouth-${now.mouth}`); if (mouthUse !== mouthWas) { mouthWas = mouthUse ?? ''; chew = snap ? 1 : 0.55 } chew = snap ? 1 : chew + (1 - chew) * 0.34
    for (const s of skins) { if (s.name.startsWith('eyes-')) s.mesh.visible = s.name === eyesUse; if (s.name.startsWith('mouth-')) s.mesh.visible = s.name === mouthUse }
    for (const s of SIDES) { const n = layerFor(art, shapes[s]); for (const h of hands[s]) h.mesh.visible = h.name === n }
    if (trunk) { trunk.go(); send(trunk) }
    for (const s of limbs) { s.go(); send(s) }
    if (moved || first) for (const s of faceSkins) if (s.mesh.visible) { s.go(); send(s) }
    flutter(go); first = false
  }
  /** 그린 뒤에 부르는 쪽이 멈춰 있어도(움직임 줄이기 · 멈춘 그림) 첫 장은 늘 맞춘다 */
  const holder = new PIXI.Container(); holder.label = 'own'; rig.root.addChild(holder); holder.onRender = () => { dirty = true; fit() }

  const undye = () => { for (const d of dyed.splice(0)) { d.mesh.destroy(); d.tex.destroy(true) } }
  return {
    points, fit: () => { dirty = true; fit() }, tick() { awake = true }, mood(m) { Object.assign(now, m) }, wear(h, c) { hatted = h; caped = c }, tuck(v) { tucked = v },
    hand(s, shape) { shapes[s] = shape ? `hand-${shape}-${s}` : `hand-${s}` },
    cloth(color) {
      undye(); if (color === null || !art.cloth) return; const img = sheet.source.resource as CanvasImageSource
      for (const s of skins) { if (!['body', 'arm-l', 'arm-r'].includes(s.name)) continue; const [x, y, w, h] = art.layers[s.name].frame, c = clothOf(`layered/${art.sheet}/${s.name}`, img, { x, y, w, h }, art.cloth); if (!c) continue; const g = s.mesh.geometry, uv = new Float32Array(g.uvs), W = sheet.source.width, H = sheet.source.height; for (let i = 0; i < uv.length; i += 2) { uv[i] = (uv[i] * W - x) / w; uv[i + 1] = (uv[i + 1] * H - y) / h }
        const tex = new PIXI.Texture({ source: new PIXI.CanvasSource({ resource: c.canvas }) }), over = new PIXI.Mesh({ geometry: new PIXI.MeshGeometry({ positions: s.pos, uvs: uv, indices: g.indices }), texture: tex }); over.tint = color; over.label = 'gear-cloth'; over.zIndex = 0.05; s.mesh.parent?.addChild(over); dyed.push({ mesh: over, tex }); const was_ = s.go; s.go = () => { was_(); if (!over.destroyed) over.geometry.getBuffer('aPosition').update() } }
    },
    destroy() { undye(); if (!holder.destroyed) holder.destroy(); for (const s of skins) if (!s.mesh.destroyed) s.mesh.destroy(); skins.length = 0; strands.length = 0 },
  }
}
