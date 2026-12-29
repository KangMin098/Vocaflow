// 휘는 2D: 한 층 = 그림 한 장 + 그물. 꼭짓점마다 뼈가 아니라 '휘는 중심선'과 '둥근 머리 겉면'을 따라간다.
import { Container, Mesh, MeshGeometry, Texture } from 'pixi.js'
import { cv } from './draw.js'
import { EYEBOX, MOUTHBOX, FRES, drawEyes, drawMouth, HEAD } from './bix-art.js'
const { sin, cos, PI, sqrt, hypot, atan2, max, min, abs, asin } = Math
export const clamp = (x, a = 0, b = 1) => min(b, max(a, x))
export const mix = (a, b, t) => a + (b - a) * t
let verts = 0
export const stats = { get verts() { return verts } }

export class Skin {
  constructor(l, cell = 14, src) {
    const { c, x0, y0, x1, y1 } = l; this.l = l
    const nx = max(1, Math.round((x1 - x0) / cell)), ny = max(1, Math.round((y1 - y0) / cell))
    const N = (nx + 1) * (ny + 1), rest = new Float32Array(N * 2), uv = new Float32Array(N * 2), idx = []
    for (let j = 0, k = 0; j <= ny; j++) for (let i = 0; i <= nx; i++, k += 2) { const u = i / nx, v = j / ny; uv[k] = u; uv[k + 1] = v; rest[k] = mix(x0, x1, u); rest[k + 1] = mix(y0, y1, v) }
    let a = null
    if (!src) { const g = c.getContext('2d', { willReadFrequently: true }); a = g.getImageData(0, 0, c.width, c.height).data }
    const full = (i, j) => { if (!a) return true; const X0 = Math.floor(i / nx * c.width), X1 = Math.ceil((i + 1) / nx * c.width), Y0 = Math.floor(j / ny * c.height), Y1 = Math.ceil((j + 1) / ny * c.height); for (let y = Y0; y < Y1; y += 2) for (let x = X0; x < X1; x += 2) if (a[(y * c.width + x) * 4 + 3]) return true; return false }
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) if (full(i, j)) { const p = j * (nx + 1) + i; idx.push(p, p + 1, p + nx + 1, p + 1, p + nx + 2, p + nx + 1) }
    this.rest = rest; this.pos = new Float32Array(rest); this.n = N; verts += N
    this.geo = new MeshGeometry({ positions: this.pos, uvs: uv, indices: new Uint32Array(idx) })
    this.tex = src || Texture.from({ resource: c, autoGenerateMipmaps: true, scaleMode: 'linear', antialias: true }, true)
    this.mesh = new Mesh({ geometry: this.geo, texture: this.tex })
    this.o = [0, 0]
  }
  bend(f) { const r = this.rest, p = this.pos, o = this.o; for (let k = 0; k < p.length; k += 2) { f(r[k], r[k + 1], o); p[k] = o[0]; p[k + 1] = o[1] } this.geo.getBuffer('aPosition').update() }
}

// 두 마디를 둥글게 휘는 팔다리: 뿌리 P, 끝 T
const NC = 25
export class Limb {
  constructor(l, len, cell) { this.skin = new Skin(l, cell || 11); this.L = len; this.cx = new Float32Array(NC); this.cy = new Float32Array(NC); this.ca = new Float32Array(NC) }
  solve(P, T, bend, map, soft = .62) {
    const L = this.L, h = L / 2; let dx = T[0] - P[0], dy = T[1] - P[1], d = max(8, hypot(dx, dy)); const q = d < L ? sqrt(max(0, h * h - d * d / 4)) : 0
    const E = [(P[0] + T[0]) / 2 + dy / d * q * bend, (P[1] + T[1]) / 2 - dx / d * q * bend]
    const A = [mix(E[0], P[0], soft), mix(E[1], P[1], soft)], B = [mix(E[0], T[0], soft), mix(E[1], T[1], soft)]
    const pt = (t) => { if (t < .25) { const u = t * 4; return [mix(P[0], A[0], u), mix(P[1], A[1], u)] } if (t > .75) { const u = t * 4 - 3; return [mix(B[0], T[0], u), mix(B[1], T[1], u)] } const u = (t - .25) * 2, v = 1 - u; return [v * v * A[0] + 2 * u * v * E[0] + u * u * B[0], v * v * A[1] + 2 * u * v * E[1] + u * u * B[1]] }
    const raw = []; let len = 0; for (let i = 0; i <= 48; i++) { const p = pt(i / 48); if (i) len += hypot(p[0] - raw[i - 1][0], p[1] - raw[i - 1][1]); p.push(len); raw.push(p) }
    for (let i = 0, j = 0; i < NC; i++) { const s = len * i / (NC - 1); while (j < 47 && raw[j + 1][2] < s) j++; const a = raw[j], b = raw[j + 1], u = clamp((s - a[2]) / max(1e-4, b[2] - a[2])); this.cx[i] = mix(a[0], b[0], u); this.cy[i] = mix(a[1], b[1], u) }
    for (let i = 0; i < NC; i++) { const a = max(0, i - 2), b = min(NC - 1, i + 2); this.ca[i] = atan2(this.cy[b] - this.cy[a], this.cx[b] - this.cx[a]) }
    const w = clamp(sqrt(L / len), .82, 1.14); this.w = w; this.end = this.ca[NC - 1]
    this.skin.bend((x, y, o) => { const s = clamp(y / L) * (NC - 1), i = min(NC - 2, s | 0), u = s - i; const a = mix(this.ca[i], this.ca[i + 1], u), over = y < 0 ? y : y > L ? y - L : 0; const X = mix(this.cx[i], this.cx[i + 1], u) + cos(a) * over + sin(a) * x * w, Y = mix(this.cy[i], this.cy[i + 1], u) + sin(a) * over - cos(a) * x * w; map(X, Y, o) })
  }
}

// 스프링 가닥: 머리털·귀·꼬리·목수건. 뿌리를 늦게 따라오고 넘쳤다 돌아온다
export class Strand {
  constructor(l, len, { up = true, k = 260, c = 13, seg = 3, wind = 1, g = 0, lim = .5, lk = .42 } = {}) { this.skin = new Skin(l, 9); Object.assign(this, { L: len, up, k, c, seg, wind, g, lim, lk }); this.p = null }
  step(R, ang, sc, dt, W) { // R: 뿌리(세계), ang: 쉬는 각(0 = 곧게)
    const l = this.L * sc / this.seg, dir = (a) => this.up ? [sin(a), -cos(a)] : [-sin(a), cos(a)]
    if (!this.p) { this.p = []; const d = dir(ang); for (let i = 1; i <= this.seg; i++) this.p.push([R[0] + d[0] * l * i, R[1] + d[1] * l * i, 0, 0]); this.R = [...R] }
    const n = 4, h = dt / n, rv = [(R[0] - this.R[0]) / dt, (R[1] - this.R[1]) / dt]
    for (let q = 1; q <= n; q++) {
      let q0 = [mix(this.R[0], R[0], q / n), mix(this.R[1], R[1], q / n)], a0 = ang
      this.p.forEach((p, i) => {
        const d = dir(a0), gx = q0[0] + d[0] * l, gy = q0[1] + d[1] * l, k = this.k * (1 - i * .16)
        const drag = .22
        p[2] += ((gx - p[0]) * k - (p[2] - rv[0] * (1 - drag)) * this.c + W[0] * this.wind * (1 + i * .5)) * h
        p[3] += ((gy - p[1]) * k - (p[3] - rv[1] * (1 - drag)) * this.c + (W[1] * this.wind + this.g) * (1 + i * .5)) * h
        p[0] += p[2] * h; p[1] += p[3] * h
        let ex = p[0] - q0[0], ey = p[1] - q0[1]; const e = hypot(ex, ey) || 1, w = clamp(e, l * .88, l * 1.16) / e
        ex *= w; ey *= w; let a = this.up ? atan2(ex, -ey) : atan2(-ex, ey), da = a - ang; da = atan2(sin(da), cos(da)); const lim = this.lim + this.lk * i; if (abs(da) > lim) { a = ang + lim * Math.sign(da); const f = dir(a), m = e * w; ex = f[0] * m; ey = f[1] * m }
        p[0] = q0[0] + ex; p[1] = q0[1] + ey; a0 = mix(ang, a, .75); q0 = p
      })
    }
    this.R = [...R]; this.sc = sc; this.ang = ang
  }
  draw(fx = 1) {
    const P = [this.R, ...this.p], n = this.seg, A = []; for (let i = 0; i < n; i++) { const dx = P[i + 1][0] - P[i][0], dy = P[i + 1][1] - P[i][1]; A.push(this.up ? atan2(dx, -dy) : atan2(-dx, dy)) }
    for (let i = 1; i < n; i++) { const d = A[i] - A[i - 1]; A[i] = A[i - 1] + atan2(sin(d), cos(d)) }
    const sg = this.up ? -1 : 1
    this.skin.bend((x, y, o) => {
      const s = y * sg / this.L * n, i = clamp(Math.floor(s), 0, n - 1), u = clamp(s - i), over = s < 0 ? s : s > n ? s - n : 0
      const m0 = i ? (A[i - 1] + A[i]) / 2 : A[0], m1 = i < n - 1 ? (A[i] + A[i + 1]) / 2 : A[n - 1], a = mix(m0, m1, u), v = 1 - u
      const X = P[i][0] * v + P[i + 1][0] * u, Y = P[i][1] * v + P[i + 1][1] * u, e = over * this.L / n * this.sc, d = this.up ? [sin(a), -cos(a)] : [-sin(a), cos(a)]
      // 마디 사이를 둥글게
      const bow = (m1 - m0) * u * v * .5 * this.L / n * this.sc
      o[0] = X + d[0] * e + (x * this.sc * fx + bow * (this.up ? -1 : 1)) * cos(a); o[1] = Y + d[1] * e + (x * this.sc * fx + bow * (this.up ? -1 : 1)) * sin(a)
    })
  }
}

// 머리 반폭 표
const RW = (() => { const t = new Float32Array(281); for (let y = -140; y <= 140; y++) { let w = 0; const h = HEAD.slice(0, 9); for (let i = 0; i < 8; i++) { const a = h[i], b = h[i + 1]; if (y >= a[1] && y <= b[1]) { w = a[0] + (b[0] - a[0]) * (i === 0 ? sqrt((y - a[1]) / (b[1] - a[1])) : i === 7 ? 1 - ((y - a[1]) / (b[1] - a[1])) ** 2 : (y - a[1]) / (b[1] - a[1])) } } t[y + 140] = max(w, 26) } return t })()
const Rw = (y) => { const q = clamp(y + 140, 0, 279.9), i = q | 0; return mix(RW[i], RW[i + 1], q - i) }

export const REST = { x: 0, y: 0, s: 1, sx: 1, sy: 1, rot: 0, hipX: 0, hipY: 0, lean: 0, bend: 0, byaw: 0, breath: 0, yaw: 0, pitch: 0, roll: 0, headY: 0, hs: 1, aN: [-26, 150], aF: [26, 150], bN: 1, bF: -1, hN: 'Rest', hF: 'Rest', haN: 0, haF: 0, fN: [-34, 0, 0, -.8], fF: [36, 0, 0, .85], kN: -1, kF: 1, ear: 0, open: 1, lookX: 0, lookY: 0, brow: 0, browTilt: 0, smile: 0, iris: 1, mouth: 0, wide: .2, grin: 1, round: 0, flap: 0 }

export class Bix {
  constructor(A) {
    this.view = new Container(); const S = (n, cell) => new Skin(A[n], cell)
    this.k = {}; const K = this.k
    K.tube = S('tube', 24); K.tail = new Strand(A.tail, 100, { k: 150, c: 9, wind: .5 })
    K.legF = new Limb(A.legF, 160); K.bootF = S('boot', 20); K.legN = new Limb(A.legN, 160); K.bootN = S('boot', 20)
    K.neck = S('neck', 20); K.torso = S('torso', 13); K.lens = new Strand(A.lens, 80, { up: false, k: 90, c: 4, g: 500, wind: .3 })
    K.scarf = S('scarf', 13); K.sa = new Strand(A.scarfA, 84, { up: false, k: 95, c: 7, g: 260, wind: 1.1, seg: 4 }); K.sb = new Strand(A.scarfB, 64, { up: false, k: 120, c: 7, g: 260, wind: 1.1, seg: 4 }); K.knot = S('knot', 14)
    // 뒷머리(머리 뒤), 귀, 정수리 가닥
    this.back = [[-124, -62, -1.25, 'lockE'], [-136, -14, -1.5, 'lockC'], [120, -66, .8, 'lockE'], [134, -20, 1.05, 'lockC'], [-88, -100, -.95, 'lockD'], [92, -100, .5, 'lockD']].map(([x, y, a, n]) => ({ x, y, a, z: -70, st: new Strand(A[n], n === 'lockD' ? 104 : n === 'lockE' ? 74 : 70, { k: 330, c: 15, wind: .5, lim: .26, lk: .22 }) }))
    K.eL = new Strand(A.ear, 128, { k: 230, c: 11, wind: .45 }); K.eR = new Strand(A.ear, 128, { k: 230, c: 11, wind: .45 })
    this.top = [[74, -104, .42, 'lockB'], [-70, -106, -.78, 'lockB'], [44, -116, .16, 'lockA'], [-42, -118, -.5, 'lockA'], [2, -122, -.16, 'lockA']].map(([x, y, a, n]) => ({ x, y, a, z: 20, st: new Strand(A[n], n === 'lockA' ? 124 : 100, { k: 320, c: 12, wind: .5, lim: .26, lk: .22 }) }))
    this.topD = [[-24, -118, -.36, 'lockD'], [26, -118, .02, 'lockD']].map(([x, y, a, n]) => ({ x, y, a, z: -10, st: new Strand(A[n], 104, { k: 320, c: 13, wind: .5, lim: .26, lk: .22 }) }))
    K.head = S('head', 20); K.mask = S('mask', 12); K.snout = S('snout', 9)
    const dyn = (B) => { const c = cv((B[2] - B[0]) * FRES, (B[3] - B[1]) * FRES); const t = Texture.from({ resource: c, scaleMode: 'linear', autoGenerateMipmaps: true }, true); const s = new Skin({ c, x0: B[0], y0: B[1], x1: B[2], y1: B[3] }, 11, t); s.c = c.getContext('2d'); return s }
    K.eyes = dyn(EYEBOX); K.mouth = dyn(MOUTHBOX)
    this.bangs = [[-6, -84, .06, 'bangA'], [12, -84, -.16, 'bangB']].map(([x, y, a, n]) => ({ x, y, a, z: 6, st: new Strand(A[n], n === 'bangA' ? 50 : 38, { up: false, k: 340, c: 13, wind: .7 }) }))
    K.gog = S('goggles', 14)
    K.armF = new Limb(A.armF, 150, 9); K.armN = new Limb(A.armN, 150, 9)
    for (const s of 'NF') for (const h of ['Open', 'Rest', 'Fist']) K['h' + s + h] = S('hand' + h, 14)
    const M = (o) => (o.skin || o).mesh, V = (...a) => a.forEach((o) => this.view.addChild(M(o)))
    this.V = V
    V(K.tube, K.tail, K.legF, K.bootF, K.legN, K.bootN, K.neck, K.torso, K.lens, K.scarf, K.sb, K.sa, K.knot)
    V(...this.back.map((b) => b.st), K.eL, K.eR, ...this.topD.map((b) => b.st), ...this.top.map((b) => b.st), K.head, K.mask, K.mouth, K.snout, K.eyes, ...this.bangs.map((b) => b.st), K.gog)
    V(K.armF, K.hFOpen, K.hFRest, K.hFFist, K.armN, K.hNOpen, K.hNRest, K.hNFist)
  }
  update(p, dt, W = [0, 0]) {
    const K = this.k, cr = cos(p.rot), sr = sin(p.rot), piv = -300
    const M = (x, y, o) => { let X = x * p.sx, Y = (y - 0) * p.sy; Y -= piv; const a = X * cr - Y * sr, b = X * sr + Y * cr + piv; o[0] = p.x + a * p.s; o[1] = p.y + b * p.s; return o }
    const pt = (x, y) => M(x, y, [0, 0])
    // 등뼈: 엉덩이(-225) → 목(-424)
    const hx = p.hipX, hy = -225 + p.hipY, L = 199, cy = cos(p.byaw), sy = sin(p.byaw)
    const T = (x, y, z, o) => {
      let u = (-225 - y) / L, th = p.lean + p.bend * clamp(u), uc = clamp(u, 0, 1.0), X, Y
      const am = p.lean + p.bend * uc / 2, ln = uc * L; X = hx + sin(am) * ln; Y = hy - cos(am) * ln
      const ov = (u - uc) * L; X += sin(th) * ov; Y -= cos(th) * ov
      const zz = z + sqrt(max(0, 1 - (x / 74) ** 2)) * 46, w = (x * cy + zz * sy) * (1 + p.breath * .035 * sin(PI * clamp(u * .9 + .1)))
      o[0] = X + cos(th) * w; o[1] = Y + sin(th) * w - p.breath * 2.5 * clamp(u); return o
    }
    const TM = (z) => (x, y, o) => { T(x, y, z, o); M(o[0], o[1], o) }
    const tp = (x, y, z = 0) => T(x, y, z, [0, 0])
    K.torso.bend(TM(-30)); K.scarf.bend(TM(-14)); K.neck.bend(TM(-40)); K.knot.bend((x, y, o) => { T(0, -362, 0, o); M(o[0] + x, o[1] + y, o) })
    // 지도통: 등 뒤에서 몸과 반대로
    { const b = tp(-6, -318, -95), a = p.lean + p.bend * .5 + .62; K.tube.bend((x, y, o) => M(b[0] + x * cos(a) - y * sin(a), b[1] + x * sin(a) + y * cos(a), o)) }
    const tilt = p.lean + p.bend
    // 다리
    for (const [n, sg] of [['F', 1], ['N', -1]]) {
      const f = p['f' + n], P = tp(31 * sg, -208, -30), A = [f[0], -47 + f[1]], c = cos(f[2]), s = sin(f[2])
      const ank = [A[0], A[1]]
      K['leg' + n].solve(P, ank, p['k' + n], M)
      K['boot' + n].bend((x, y, o) => { const X = x * f[3], Y = y; M(A[0] + X * c - Y * s, A[1] + X * s + Y * c, o) })
    }
    // 머리
    const N = tp(0, -418, -40), hr = p.roll + tilt * .35, ch = cos(hr), sh = sin(hr), hsy = p.hs, hsx = 1 / sqrt(p.hs), HM = (x, y, o) => { const X = x * hsx, Y = (y - 132) * hsy + p.headY + 6; return M(N[0] + X * ch - Y * sh, N[1] + X * sh + Y * ch, o) }
    const yw = p.yaw, sw = sin(yw), sp = sin(p.pitch), cw = cos(yw)
    const H = (x, y, z, o) => { const R = Rw(y), u = clamp(x / R, -1, 1), a = clamp(asin(u) + yw, -PI / 2, PI / 2), d = cos(a) * sqrt(max(0, 1 - (y / 142) ** 2)); const X = R * sin(a) + (x - u * R) * cw + z * sw, Y = y + sp * (92 * d + z) - abs(sp) * 0; return HM(X, Y, o) }
    K.head.bend((x, y, o) => HM(x + yw * 7, y + sp * 7, o))
    const HZ = (z) => (x, y, o) => H(x, y, z, o)
    K.mask.bend((x, y, o) => { const R = Rw(y), u = clamp(x / R, -1, 1), a = asin(u) + yw * (1 - abs(u) ** 5); HM(R * sin(clamp(a, -PI / 2, PI / 2)) + yw * 7 * abs(u) ** 5, y + sp * 92 * cos(a) * sqrt(1 - (y / 142) ** 2) * (1 - abs(u) ** 5) + sp * 7, o) }); K.eyes.bend(HZ(3))
    K.mouth.bend((x, y, o) => H(x, y, 14 * (1 - (x / 70) ** 2), o))
    K.snout.bend((x, y, o) => { const q = clamp((y + 34) / 90), z = 52 * q * q * (3 - 2 * q); H(x, y - p.flap * q * q * 10, z, o) })
    K.gog.bend((x, y, o) => H(x, y - 88, 16 * (1 - min(1, abs(x) / 150) ** 3), o))
    const face = p; drawEyes(K.eyes.c, face); drawMouth(K.mouth.c, face); K.eyes.tex.source.update(); K.mouth.tex.source.update()
    // 가닥들
    const ang = hr + p.rot, sc = p.s, O = [0, 0], go = (st, x, y, z, a, fx) => { H(x, y, z, O); st.step([O[0], O[1]], a + ang, sc, dt, W); st.draw(fx) }
    const hp = (b) => { const X = b.x * cw + b.z * sw, Y = b.y + sp * b.z; HM(X, Y, O); b.st.step([O[0], O[1]], b.a + ang + yw * .16, sc, dt, W); b.st.draw() }
    this.back.forEach(hp); this.topD.forEach(hp); this.top.forEach(hp)
    for (const s of [-1, 1]) { const st = s < 0 ? K.eL : K.eR; HM(s * 126 * (.35 + .65 * cw) - 34 * sw, -52 + sp * -20, O); st.step([O[0], O[1]], s * (1.12 - p.ear * .75 - (s * yw > 0 ? .1 : 0)) + ang, sc, dt, W); st.draw(s * (s * yw > 0 ? 1 - .3 * abs(sw) : 1)) }
    this.bangs.forEach((b) => { H(b.x, b.y, b.z + 8, O); b.st.step([O[0], O[1]], b.a + ang, sc, dt, W); b.st.draw() })
    { const a = tp(64, -300, -20); }
    { const a = tp(0, -190, -130), q = M(a[0] + 52, a[1], [0, 0]); K.tail.step(q, 1.05 + tilt + p.rot, sc, dt, W); K.tail.draw() }
    { const a = tp(40, -226, 4), q = M(a[0], a[1], [0, 0]); K.lens.step(q, p.rot, sc * .9, dt, W); K.lens.draw() }
    { const a = tp(0, -358, 4), q = M(a[0], a[1], [0, 0]); K.sa.step(q, .16 + p.rot + tilt, sc, dt, W); K.sa.draw(); K.sb.step(q, -.42 + p.rot + tilt, sc, dt, W); K.sb.draw() }
    // 팔과 손
    for (const [n, sg] of [['F', 1], ['N', -1]]) {
      const P = tp(57 * sg, -388, -26), t = p['a' + n], A = [P[0] + t[0], P[1] + t[1]], l = K['arm' + n]
      l.solve(P, A, p['b' + n], M, .58)
      const e = l.end - PI / 2 + p['ha' + n], c = cos(e), s = sin(e)
      for (const h of ['Open', 'Rest', 'Fist']) { const m = K['h' + n + h]; m.mesh.visible = p['h' + n] === h; if (m.mesh.visible) m.bend((x, y, o) => { const X = x * sg * mix(l.w * .96, 1, clamp((y - 2) / 16)), Y = y - 3; M(A[0] + X * c - Y * s, A[1] + X * s + Y * c, o) }) }
    }
  }
}
