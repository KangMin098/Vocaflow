// apps/web/src/components/kids/papercut/motion/rig/bend.ts
// 그물 살의 셈(Pixi 없음): 두 마디를 둥글게 휘는 팔다리 · 늦게 따라오는 가닥 · 고개를 돌리는 둥근 얼굴 · 숨 쉬는 몸통. 시계는 밖에서 넘긴다.
export type XY = { x: number; y: number }
const { sin, cos, atan2, hypot, sqrt, abs, PI } = Math
const clamp = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v), mix = (a: number, b: number, t: number) => a + (b - a) * t
/** 가장 가까운 쪽으로 편 각 */
export const wrap = (a: number): number => atan2(sin(a), cos(a))

/** 꺾은선(점 셋)에서 잰 자리: s = 따라간 만큼(0~1, 밖으로 나가면 그 너머), n = 옆으로 벗어난 만큼(그림 단위) */
export function along(line: readonly (readonly [number, number])[], x: number, y: number): { s: number; n: number } {
  const len = line.slice(1).map((b, i) => hypot(b[0] - line[i][0], b[1] - line[i][1])), all = len.reduce((a, b) => a + b, 0) || 1
  let best = { d: Infinity, s: 0, n: 0 }, from = 0
  len.forEach((l, i) => {
    const a = line[i], b = line[i + 1], ux = (b[0] - a[0]) / (l || 1), uy = (b[1] - a[1]) / (l || 1), t = (x - a[0]) * ux + (y - a[1]) * uy, lo = i === 0 ? -Infinity : 0, hi = i === len.length - 1 ? Infinity : l, q = clamp(t, lo, hi)
    const px = a[0] + ux * q, py = a[1] + uy * q, d = hypot(x - px, y - py), n = (x - a[0]) * -uy + (y - a[1]) * ux
    if (d < best.d) best = { d, s: (from + q) / all, n: Math.sign(n || 1) * (q === t ? abs(n) : d) }; from += l
  })
  return { s: best.s, n: best.n }
}

const KNOTS = 21
/** 휘는 중심선. 마디 a → b → c 를 지나되 b 에서 꺾이지 않고 둥글게 돈다 */
export class Curve {
  readonly x = new Float32Array(KNOTS); readonly y = new Float32Array(KNOTS); readonly a = new Float32Array(KNOTS); private readonly da = new Float32Array(KNOTS); length = 1
  private readonly fx = new Float32Array(41); private readonly fy = new Float32Array(41); private readonly fl = new Float32Array(41)
  /** soft: 관절 둘레의 어디까지 둥근가(0 = 꺾임 · 1 = 마디 전체) */
  set(a: XY, b: XY, c: XY, soft = 0.6): this {
    const p = { x: mix(b.x, a.x, soft), y: mix(b.y, a.y, soft) }, q = { x: mix(b.x, c.x, soft), y: mix(b.y, c.y, soft) }, { fx, fy, fl } = this
    let total = 0
    for (let i = 0; i <= 40; i++) {
      const t = i / 40; let X: number, Y: number
      if (t < 0.25) { X = mix(a.x, p.x, t * 4); Y = mix(a.y, p.y, t * 4) } else if (t > 0.75) { X = mix(q.x, c.x, t * 4 - 3); Y = mix(q.y, c.y, t * 4 - 3) }
      else { const u = (t - 0.25) * 2, v = 1 - u; X = v * v * p.x + 2 * u * v * b.x + u * u * q.x; Y = v * v * p.y + 2 * u * v * b.y + u * u * q.y }
      if (i) total += hypot(X - fx[i - 1], Y - fy[i - 1]); fx[i] = X; fy[i] = Y; fl[i] = total
    }
    this.length = total || 1
    for (let i = 0, j = 0; i < KNOTS; i++) { const s = (total * i) / (KNOTS - 1); while (j < 39 && fl[j + 1] < s) j++; const u = clamp((s - fl[j]) / (fl[j + 1] - fl[j] || 1)); this.x[i] = mix(fx[j], fx[j + 1], u); this.y[i] = mix(fy[j], fy[j + 1], u) }
    for (let i = 0; i < KNOTS; i++) { const m = Math.max(0, i - 1), n = Math.min(KNOTS - 1, i + 1); this.a[i] = atan2(this.y[n] - this.y[m], this.x[n] - this.x[m]) }
    for (let i = 0; i < KNOTS - 1; i++) this.da[i] = wrap(this.a[i + 1] - this.a[i])
    return this
  }
  /** 따라간 만큼 s 와 옆으로 n → 자리. 끝을 넘으면 그 방향으로 곧게 */
  at(s: number, n: number, out: Float32Array, k: number): void {
    const f = clamp(s) * (KNOTS - 1), i = Math.min(KNOTS - 2, f | 0), u = f - i, over = (s < 0 ? s : s > 1 ? s - 1 : 0) * this.length
    const a = this.a[i] + this.da[i] * u, c = cos(a), d = sin(a)
    out[k] = mix(this.x[i], this.x[i + 1], u) + c * over - d * n; out[k + 1] = mix(this.y[i], this.y[i + 1], u) + d * over + c * n
  }
}

/** 늦게 따라오는 가닥(귀 · 꼬리 · 옷자락 · 머리털). 마디마다 스프링. 뿌리의 옮김과 돎이 들어오고, 넘쳤다 돌아온다 */
export class Strand {
  readonly px: Float64Array; readonly py: Float64Array; private vx: Float64Array; private vy: Float64Array; private rx = 0; private ry = 0; private fresh = true; private readonly way = new Float64Array(8); private readonly in0 = new Float64Array(8); private readonly out1 = new Float64Array(8)
  constructor(readonly length: number, /** 무른 정도 0(빳빳) ~ 1(치렁) */ readonly soft: number, readonly joints = 3) { this.px = new Float64Array(joints + 1); this.py = new Float64Array(joints + 1); this.vx = new Float64Array(joints + 1); this.vy = new Float64Array(joints + 1) }
  /** 쉬는 자세로 곧게 */
  settle(x: number, y: number, angle: number, k = 1): void { const l = (this.length * k) / this.joints; for (let i = 0; i <= this.joints; i++) { this.px[i] = x + cos(angle) * l * i; this.py[i] = y + sin(angle) * l * i; this.vx[i] = this.vy[i] = 0 } this.rx = x; this.ry = y; this.fresh = false }
  /** 온몸이 옮겨 간 만큼(가닥의 자리에서는 반대로 밀린다) */
  carry(dx: number, dy: number): void { if (this.fresh) return; const m = 0.9; for (let i = 1; i <= this.joints; i++) { this.px[i] -= dx * m * (0.35 + 0.65 * (i / this.joints)); this.py[i] -= dy * m * (0.35 + 0.65 * (i / this.joints)) } }
  step(x: number, y: number, angle: number, dt: number, k = 1): void {
    if (this.fresh) { this.settle(x, y, angle, k); return }
    const l = (this.length * k) / this.joints, stiff = mix(420, 80, this.soft), damp = mix(17, 6.5, this.soft), most = mix(0.3, 0.62, this.soft), n = 4, h = Math.min(dt, 1 / 20) / n, x0 = this.rx, y0 = this.ry
    for (let q = 1; q <= n; q++) {
      this.px[0] = mix(x0, x, q / n); this.py[0] = mix(y0, y, q / n); let hold = angle
      for (let i = 1; i <= this.joints; i++) {
        const gx = this.px[i - 1] + cos(hold) * l, gy = this.py[i - 1] + sin(hold) * l, s = stiff * (1 - (i - 1) * 0.16)
        this.vx[i] += ((gx - this.px[i]) * s - this.vx[i] * damp) * h; this.vy[i] += ((gy - this.py[i]) * s - this.vy[i] * damp) * h
        const nx = this.px[i] + this.vx[i] * h, ny = this.py[i] + this.vy[i] * h; let a = atan2(ny - this.py[i - 1], nx - this.px[i - 1]); const off = wrap(a - angle), lim = most * (0.7 + 0.5 * i), len = clamp(hypot(nx - this.px[i - 1], ny - this.py[i - 1]), l * 0.9, l * 1.14)
        if (abs(off) > lim) { a = angle + Math.sign(off) * lim; this.vx[i] *= 0.8; this.vy[i] *= 0.8 }
        this.px[i] = this.px[i - 1] + cos(a) * len; this.py[i] = this.py[i - 1] + sin(a) * len; hold = angle + wrap(a - angle) * 0.75
      }
    }
    this.rx = x; this.ry = y
  }
  /** 가닥을 그리기 전에 한 번: 마디마다 들고 나는 방향 */
  ready(): this { const J = this.joints; for (let i = 0; i < J; i++) this.way[i] = atan2(this.py[i + 1] - this.py[i], this.px[i + 1] - this.px[i]); for (let i = 0; i < J; i++) { const me = this.way[i]; this.in0[i] = i ? me - wrap(me - this.way[i - 1]) / 2 : me; this.out1[i] = i < J - 1 ? me + wrap(this.way[i + 1] - me) / 2 : me } return this }
  /** 가닥 위의 자리(s 0~1, 옆 n). ready 다음에 */
  at(s: number, n: number, out: Float32Array, k: number): void {
    const J = this.joints, f = s * J, i = f < 1 ? 0 : f >= J ? J - 1 : f | 0, u = clamp(f - i), over = (s < 0 ? s : s > 1 ? s - 1 : 0) * this.length, a0 = this.in0[i], a1 = this.out1[i], a = a0 + (a1 - a0) * u, c = cos(a), d = sin(a), bow = n - (a1 - a0) * u * (1 - u) * 0.5 * (this.length / J)
    out[k] = this.px[i] + (this.px[i + 1] - this.px[i]) * u + c * over - d * bow; out[k + 1] = this.py[i] + (this.py[i + 1] - this.py[i]) * u + d * over + c * bow
  }
}

/** 둥근 얼굴: 겉면의 한 점이 고개를 yaw 만큼 돌리고 pitch 만큼 숙였을 때 가는 자리. half = 그 높이에서 머리의 반폭, up = 겉면에서 솟은 높이 */
export function turnFace(x: number, y: number, half: number, tall: number, up: number, yaw: number, pitch: number): [number, number] {
  const u = clamp(x / (half || 1), -1, 1), edge = abs(u) ** 6 // 테두리에 닿은 것은 테두리를 떠나지 않는다
  const a = clamp(Math.asin(u) + yaw * (1 - edge), -PI / 2, PI / 2), deep = cos(a) * sqrt(Math.max(0, 1 - (y / (tall || 1)) ** 2))
  return [half * sin(a) + (x - u * half) + up * sin(yaw), y + sin(pitch) * (tall * 0.62 * deep + up) * (1 - edge)]
}
/** 눈동자: 눈의 가운데만 보는 쪽으로 밀리고 테두리는 그대로다. shut 1 이면 아래 눈꺼풀 쪽으로 접힌다 */
export function lookEye(x: number, y: number, cx: number, cy: number, r: number, dx: number, dy: number, shut: number): [number, number] {
  const d = hypot(x - cx, y - cy) / r, w = d >= 1 ? 0 : (1 - d * d) ** 2, line = cy + r * 0.34, Y = y + dy * w; return [x + dx * w, d < 1.7 ? line + (Y - line) * (1 - 0.92 * shut) : Y]
}
/** 몸통: 두 끝(엉덩이 v=0 · 목 v=1)은 그대로 두고 가운데가 휘고 가슴이 부푼다 */
export function breathe(x: number, v: number, bow: number, breath: number): number { const m = sin(PI * clamp(v)); return x * (1 + 0.03 * breath * sin(PI * clamp(v * 0.8 + 0.2))) + bow * m }
