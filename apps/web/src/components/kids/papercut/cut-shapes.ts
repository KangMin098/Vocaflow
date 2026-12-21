// apps/web/src/components/kids/papercut/cut-shapes.ts
// 「펼치는 책 세상」 오린 모양 다섯(조약돌·잎·둥근 뭉게구름·찢은 띠·꼬리표) — 정본 PLAY_ART_DIRECTION_DESIGN §4.1.
// 네 귀가 같지 않고, 가장자리가 손으로 오린 듯 미세하게 흔들린다. 같은 모양이라도 씨앗값으로 조금씩 달라진다.
// 순수 함수(시계·난수 전역 없음) — 같은 씨앗이면 같은 경로다(서버·클라이언트 그림이 어긋나지 않는다).

export type CutKind = 'pebble' | 'leaf' | 'cloud' | 'strip' | 'tag'
export const CUT_KINDS: readonly CutKind[] = ['pebble', 'leaf', 'cloud', 'strip', 'tag']

type Pt = readonly [number, number]

/** 씨앗 → 0..1 난수열(mulberry32). */
export function seeded(seed: number): () => number {
  let a = (seed | 0) ^ 0x9e3779b9
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** 문자열 → 씨앗(같은 이름이면 같은 모양). */
export function seedOf(text: string): number {
  let h = 2166136261
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619)
  return h >>> 0
}

/** 기울기 — 2~4도, 씨앗으로 방향과 크기가 정해진다(정본: 2~4도 기울며). */
export function tiltOf(seed: number): number {
  const r = seeded(seed + 17)
  const deg = 2 + r() * 2
  return Math.round((r() < 0.5 ? -deg : deg) * 10) / 10
}

const f = (n: number) => Math.round(n * 10) / 10

/** 닫힌 점열 → Catmull-Rom 곡선(부드러운 오린 선). */
function smooth(points: Pt[]): string {
  const n = points.length
  let d = `M${f(points[0][0])} ${f(points[0][1])}`
  for (let i = 0; i < n; i++) {
    const p0 = points[(i - 1 + n) % n], p1 = points[i], p2 = points[(i + 1) % n], p3 = points[(i + 2) % n]
    const c1: Pt = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6]
    const c2: Pt = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6]
    d += `C${f(c1[0])} ${f(c1[1])} ${f(c2[0])} ${f(c2[1])} ${f(p2[0])} ${f(p2[1])}`
  }
  return d + 'Z'
}

/** 꺾인 선(찢은 가장자리) 그대로. */
function jagged(points: Pt[]): string {
  return points.map((p, i) => `${i ? 'L' : 'M'}${f(p[0])} ${f(p[1])}`).join('') + 'Z'
}

/**
 * 오린 모양 경로. w×h 좌표계(viewBox 0 0 w h)를 채우되 가장자리에 2% 여백을 둔다(흔들림이 잘리지 않게).
 * 네 귀의 둥글기는 씨앗으로 서로 다르게 정한다.
 */
export function cutPath(kind: CutKind, w: number, h: number, seed: number): string {
  const r = seeded(seed)
  const m = Math.min(w, h)
  const wob = m * 0.012 // 손 오린 흔들림
  const jit = () => (r() - 0.5) * 2 * wob
  const cx = w / 2, cy = h / 2
  const pad = m * 0.03
  const rx = cx - pad, ry = cy - pad

  if (kind === 'pebble') {
    // 초타원 + 귀마다 다른 둥글기 — 위·아래·좌·우가 같지 않다.
    const corner = [0.55 + r() * 0.35, 0.55 + r() * 0.35, 0.55 + r() * 0.35, 0.55 + r() * 0.35]
    const pts: Pt[] = []
    const N = 28
    for (let i = 0; i < N; i++) {
      const t = (i / N) * Math.PI * 2
      const q = Math.floor(((t + Math.PI / 4) % (Math.PI * 2)) / (Math.PI / 2)) % 4
      const e = 2 / (1 + corner[q] * 1.6) // 작을수록 각진 귀
      const c = Math.cos(t), s = Math.sin(t)
      const x = Math.sign(c) * Math.pow(Math.abs(c), e) * rx
      const y = Math.sign(s) * Math.pow(Math.abs(s), e) * ry
      pts.push([cx + x + jit(), cy + y + jit()])
    }
    return jagged(pts) // 손으로 오린 짧은 직선 면(가위질) — 크기의 약 1.2% 흔들림
  }

  if (kind === 'leaf') {
    // 아몬드 — 양 끝이 뾰족하고 위·아래 볼록이 다르다.
    const top = 0.85 + r() * 0.15, bot = 0.75 + r() * 0.2
    const pts: Pt[] = []
    const N = 13
    for (let i = 0; i <= N; i++) {
      const u = i / N
      const x = pad + u * (w - 2 * pad)
      pts.push([x + jit(), cy - Math.sin(u * Math.PI) * ry * top + jit()])
    }
    for (let i = N - 1; i >= 1; i--) {
      const u = i / N
      const x = pad + u * (w - 2 * pad)
      pts.push([x + jit(), cy + Math.sin(u * Math.PI) * ry * bot + jit()])
    }
    return jagged(pts) // 손으로 오린 짧은 직선 면(가위질) — 크기의 약 1.2% 흔들림
  }

  if (kind === 'cloud') {
    // 둥근 뭉게구름 — 크기가 제각각인 원 3~5개를 합친 바깥선, 아래는 평평(산맥처럼 뾰족한 혹 없이).
    const bumps = 3 + Math.floor(r() * 3)
    const base = h - pad
    const circles: [number, number, number][] = []
    for (let b = 0; b < bumps; b++) {
      const u = (b + 0.5) / bumps
      const mid = 1 - Math.abs(u - 0.5) * 1.3 // 가운데 혹이 높고 크다
      const rad = Math.min(ry * (0.55 + 0.45 * mid) * (0.85 + r() * 0.25), ((w - 2 * pad) / bumps) * 0.8)
      circles.push([pad + rad * 0.9 + u * (w - 2 * pad - rad * 1.8), base - rad * (0.75 + 0.3 * mid) + jit(), rad])
    }
    const ox = cx, oy = base - ry * 0.3
    const pts: Pt[] = []
    const N = 72
    for (let i = 0; i < N; i++) {
      const t = (i / N) * Math.PI * 2
      const ux = Math.cos(t), uy = Math.sin(t)
      let best = 0
      for (const [ccx, ccy, cr] of circles) {
        const dx = ccx - ox, dy = ccy - oy
        const bb = ux * dx + uy * dy
        const disc = bb * bb - (dx * dx + dy * dy) + cr * cr
        if (disc >= 0) best = Math.max(best, bb + Math.sqrt(disc))
      }
      let x = ox + ux * best, y = oy + uy * best
      if (y > base) { const k = (base - oy) / uy; x = ox + ux * k; y = base }
      if (y < base - 0.01 || i % 3 === 0) pts.push([x + jit() * 0.4, y])
    }
    return smooth(pts)
  }

  if (kind === 'strip') {
    // 찢은 띠 — 위·아래는 살짝 물결, 좌·우는 톱니로 찢겼다.
    const pts: Pt[] = []
    const N = 9
    for (let i = 0; i <= N; i++) pts.push([pad + (i / N) * (w - 2 * pad) + jit(), pad + Math.sin(i * 1.3 + r()) * wob * 1.5])
    const teeth = 7
    for (let i = 1; i < teeth; i++) pts.push([w - pad - (i % 2 ? m * 0.035 * (0.5 + r()) : 0), pad + (i / teeth) * (h - 2 * pad)])
    for (let i = N; i >= 0; i--) pts.push([pad + (i / N) * (w - 2 * pad) + jit(), h - pad + Math.sin(i * 1.7 + r()) * wob * 1.5])
    for (let i = teeth - 1; i >= 1; i--) pts.push([pad + (i % 2 ? m * 0.035 * (0.5 + r()) : 0), pad + (i / teeth) * (h - 2 * pad)])
    return jagged(pts)
  }

  // tag — 꼬리표: 왼쪽이 뾰족한 머리, 오른쪽 귀는 둥글기가 서로 다르다.
  const head = Math.min(w * 0.22, h * 0.6)
  const rTop = m * (0.1 + r() * 0.12), rBot = m * (0.16 + r() * 0.12)
  const pts: Pt[] = [
    [pad + jit(), cy + jit()],
    [pad + head + jit(), pad + jit()],
    [w - pad - rTop + jit(), pad + jit()],
    [w - pad - rTop * 0.3, pad + rTop * 0.3],
    [w - pad + jit(), pad + rTop + jit()],
    [w - pad + jit(), h - pad - rBot + jit()],
    [w - pad - rBot * 0.3, h - pad - rBot * 0.3],
    [w - pad - rBot + jit(), h - pad + jit()],
    [pad + head + jit(), h - pad + jit()],
  ]
  return smooth(pts)
}

/** 꼬리표 구멍(끈 꿰는 자리) 중심 — tag 에만. */
export function tagHole(w: number, h: number): { x: number; y: number; r: number } {
  const m = Math.min(w, h)
  const head = Math.min(w * 0.22, h * 0.6)
  return { x: m * 0.03 + head * 0.55, y: h / 2, r: m * 0.07 }
}
