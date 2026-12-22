// apps/web/src/components/kids/papercut/art/paper.tsx
// 오린 종이 원화 공용 틀 — 정본 PLAY_ART_DIRECTION_DESIGN §4.2(종이 결·안쪽 1px 밝은 선·색 그림자) §4.5(한 스타일).
// 모든 조각은 가위로 자른 듯 곧은 선이 살짝 꺾이거나(cut) 손으로 오린 곡선이 미세하게 흔들린다(blob·capsule·leaf).
// 순수 계산(씨앗 고정) — 서버·클라이언트 그림이 같다. 결(#pc-grain)은 PapercutRoot 의 PaperDefs 가 있을 때만 보인다.
'use client'
import { useId, type ReactNode } from 'react'
import { seeded } from '../cut-shapes'
import { useArtRaster, useArtRasters } from '../game-art/context'

export type ArtProps = {
  /** 높이(px) — 너비는 viewBox 비로 정해진다 */
  size?: number
  className?: string
  /** 있으면 role=img + 제목, 없으면 장식(aria-hidden) */
  title?: string
}

export type Pt = readonly [number, number]

/** 작은 고정 종이 색 — 섬 토큰(--pc-*)이 없을 때의 대체값도 여기서 정한다. */
export const C = {
  accent: 'var(--pc-accent, #FF7A59)',
  accentDeep: 'var(--pc-accent-deep, #C9583F)',
  ground: 'var(--pc-ground, #4FBF7A)',
  grass: 'var(--pc-grass-front, #2FA866)',
  groundDeep: 'var(--pc-ground-deep, #5B9A6E)',
  paper: 'var(--pc-paper, #FFF8EC)',
  ink: 'var(--pc-ink, #2A2340)',
  retry: 'var(--pc-retry, #CFC8BC)',
  shade: 'var(--pc-shade, #4E6A5C)',
  sun: '#FFC93C',
  sunDeep: '#E8A21E',
  coral: '#FF7A59',
  leaf: '#4DB870',
  leafDeep: '#2E8A57',
  sky: '#6CCBFF',
  skyDeep: '#2F80ED',
  berry: '#FF4F8B',
  plum: '#7B3FE4',
  bark: '#B86B4B',
  barkDeep: '#7A4A35',
  sand: '#FFE3B8',
  sandDeep: '#F2C48C',
  stone: '#EFE6D6',
  stoneDeep: '#BFB3A1',
  night: '#3B2F5C',
  /* 만질 수 있는 것의 진한 강조색 묶음(정본 보완 2) — 토큰이 없을 때의 값이 곧 정본 값 */
  aPink: 'var(--pc-a-pink, #FF4F8B)',
  aPinkDeep: 'var(--pc-a-pink-deep, #D02F6B)',
  aOrange: 'var(--pc-a-orange, #FF8A1F)',
  aOrangeDeep: 'var(--pc-a-orange-deep, #D4650A)',
  aYellow: 'var(--pc-a-yellow, #FFC93C)',
  aYellowDeep: 'var(--pc-a-yellow-deep, #DE9C12)',
  aGreen: 'var(--pc-a-green, #22B573)',
  aGreenDeep: 'var(--pc-a-green-deep, #13875A)',
  aBlue: 'var(--pc-a-blue, #2F80ED)',
  aBlueDeep: 'var(--pc-a-blue-deep, #1D5CB8)',
  aPurple: 'var(--pc-a-purple, #7B3FE4)',
  aPurpleDeep: 'var(--pc-a-purple-deep, #5626AE)',
  /* 서 있는 것의 접힌 받침 종이 */
  base: '#E6D5B5',
  baseDeep: '#BFA580',
} as const

/** 강조색 여섯(씨앗으로 고를 때) — [바탕, 진한 쪽]. */
export const ACCENTS: readonly (readonly [string, string])[] = [
  [C.aPink, C.aPinkDeep], [C.aOrange, C.aOrangeDeep], [C.aYellow, C.aYellowDeep],
  [C.aGreen, C.aGreenDeep], [C.aBlue, C.aBlueDeep], [C.aPurple, C.aPurpleDeep],
]

export type Variant = 0 | 1 | 2
/** 변형·씨앗 공용 속성(구름·깃발·꽃·덤불) — 같은 변형이라도 씨앗으로 크기·기울기·좌우가 조금씩 다르다. */
export type VariantProps = { variant?: Variant; seed?: number }

/** 씨앗 → 크기(0.86~1)·기울기(-4~4도)·좌우 뒤집기. 씨앗이 없으면 그대로. */
export function jitterOf(seed: number | undefined): { scale: number; tilt: number; mirror: boolean } {
  if (seed === undefined) return { scale: 1, tilt: 0, mirror: false }
  const r = seeded(seed * 7 + 3)
  return { scale: Math.round((0.86 + r() * 0.14) * 100) / 100, tilt: Math.round((r() - 0.5) * 80) / 10, mirror: r() < 0.5 }
}

/** 기준점(ax,ay)을 축으로 씨앗 흔들림을 거는 transform 문자열. */
export function jitterTransform(seed: number | undefined, ax: number, ay: number): string | undefined {
  if (seed === undefined) return undefined
  const { scale, tilt, mirror } = jitterOf(seed)
  return `translate(${ax} ${ay}) rotate(${tilt}) scale(${mirror ? -scale : scale} ${scale}) translate(${-ax} ${-ay})`
}

const f = (n: number) => Math.round(n * 10) / 10

/** 닫힌 점열 → 부드러운 곡선(Catmull-Rom). */
export function smoothPath(points: readonly Pt[]): string {
  const n = points.length
  let d = `M${f(points[0][0])} ${f(points[0][1])}`
  for (let i = 0; i < n; i++) {
    const p0 = points[(i - 1 + n) % n], p1 = points[i], p2 = points[(i + 1) % n], p3 = points[(i + 2) % n]
    d += `C${f(p1[0] + (p2[0] - p0[0]) / 6)} ${f(p1[1] + (p2[1] - p0[1]) / 6)} ${f(p2[0] - (p3[0] - p1[0]) / 6)} ${f(p2[1] - (p3[1] - p1[1]) / 6)} ${f(p2[0])} ${f(p2[1])}`
  }
  return d + 'Z'
}

/**
 * 손으로 오린 곡선 — 부드러운 닫힌 곡선(Catmull-Rom)을 크기의 약 9% 길이 짧은 직선 면으로 끊고,
 * 각 꺾임점을 크기의 약 1.5% 만큼 씨앗 고정으로 흔든다(가위질 자국). 아주 작은 조각(<10)은 부드러운 그대로.
 */
export function handCut(points: readonly Pt[], seed: number, amp = 0.015): string {
  const xs = points.map((p) => p[0]), ys = points.map((p) => p[1])
  const size = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys))
  if (size < 10) return smoothPath(points)
  const r = seeded(seed * 13 + 5)
  const facet = Math.max(3, size * 0.09)
  const a = size * amp
  const n = points.length
  const out: Pt[] = []
  for (let i = 0; i < n; i++) {
    const p0 = points[(i - 1 + n) % n], p1 = points[i], p2 = points[(i + 1) % n], p3 = points[(i + 2) % n]
    const steps = Math.max(1, Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / facet))
    for (let k = 0; k < steps; k++) {
      const t = k / steps, t2 = t * t, t3 = t2 * t
      const x = 0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3)
      const y = 0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3)
      out.push([x + (r() - 0.5) * 2 * a, y + (r() - 0.5) * 2 * a])
    }
  }
  return out.map((p, i) => `${i ? 'L' : 'M'}${f(p[0])} ${f(p[1])}`).join('') + 'Z'
}

/** 가위로 자른 다각형 — 꼭짓점이 살짝 흔들리고 긴 변은 한두 번 꺾인다(크기의 약 1.5%). */
export function cut(points: readonly Pt[], seed: number, jit = 1): string {
  const r = seeded(seed)
  const j = () => (r() - 0.5) * 2 * jit
  const out: Pt[] = []
  for (let i = 0; i < points.length; i++) {
    const a = points[i], b = points[(i + 1) % points.length]
    out.push([a[0] + j(), a[1] + j()])
    const dx = b[0] - a[0], dy = b[1] - a[1]
    const len = Math.hypot(dx, dy)
    const kinks = len > 44 ? 2 : len > 16 ? 1 : 0
    for (let q = 0; q < kinks; q++) {
      const t = (q + 0.3 + r() * 0.4) / kinks
      const k = (r() - 0.5) * 2 * Math.max(jit * 1.3, len * 0.018)
      out.push([a[0] + dx * t - (dy / len) * k, a[1] + dy * t + (dx / len) * k])
    }
  }
  return out.map((p, i) => `${i ? 'L' : 'M'}${f(p[0])} ${f(p[1])}`).join('') + 'Z'
}

/** 손으로 오린 둥근 조각(타원 + 흔들림). */
export function blob(cx: number, cy: number, rx: number, ry: number, seed: number, wob = 0.04, n = 14): string {
  const r = seeded(seed)
  const pts: Pt[] = []
  const phase = r() * Math.PI
  for (let i = 0; i < n; i++) {
    const t = phase + (i / n) * Math.PI * 2
    const k = 1 + (r() - 0.5) * 2 * wob
    pts.push([cx + Math.cos(t) * rx * k, cy + Math.sin(t) * ry * k])
  }
  return handCut(pts, seed)
}

/** 두 점을 잇는 둥근 막대(팔·다리·줄기·기둥). r1=시작 굵기, r2=끝 굵기. */
export function capsule(x1: number, y1: number, x2: number, y2: number, r1: number, r2: number, seed: number): string {
  const rr = seeded(seed)
  const j = () => (rr() - 0.5) * 0.6
  const a = Math.atan2(y2 - y1, x2 - x1)
  const pts: Pt[] = []
  for (let i = 0; i <= 4; i++) {
    const t = a - Math.PI / 2 + (i / 4) * Math.PI
    pts.push([x2 + Math.cos(t) * r2 + j(), y2 + Math.sin(t) * r2 + j()])
  }
  for (let i = 0; i <= 4; i++) {
    const t = a + Math.PI / 2 + (i / 4) * Math.PI
    pts.push([x1 + Math.cos(t) * r1 + j(), y1 + Math.sin(t) * r1 + j()])
  }
  return handCut(pts, seed)
}

/** 잎(아몬드) — 중심·길이·폭·각도(도). */
export function leaf(cx: number, cy: number, len: number, wid: number, deg: number, seed: number): string {
  const r = seeded(seed)
  const a = (deg * Math.PI) / 180
  const ca = Math.cos(a), sa = Math.sin(a)
  const pts: Pt[] = []
  const N = 6
  const loc: Pt[] = []
  for (let i = 0; i <= N; i++) loc.push([-len / 2 + (i / N) * len, -Math.sin((i / N) * Math.PI) * wid / 2 * (0.95 + r() * 0.1)])
  for (let i = N - 1; i >= 1; i--) loc.push([-len / 2 + (i / N) * len, Math.sin((i / N) * Math.PI) * wid / 2 * (0.85 + r() * 0.1)])
  for (const [x, y] of loc) pts.push([cx + x * ca - y * sa, cy + x * sa + y * ca])
  return handCut(pts, seed)
}

/** 별 꼭짓점(뾰족 n개). */
export function starPoints(cx: number, cy: number, ro: number, ri: number, n = 5, rotDeg = -90): Pt[] {
  const pts: Pt[] = []
  for (let i = 0; i < n * 2; i++) {
    const t = ((rotDeg + (i * 180) / n) * Math.PI) / 180
    const rad = i % 2 ? ri : ro
    pts.push([cx + Math.cos(t) * rad, cy + Math.sin(t) * rad])
  }
  return pts
}

/**
 * 경로를 위아래로 옮긴 사본 — 절대 좌표 명령(M L C Q S T V H Z)만 쓴다(이 모음의 모든 경로가 그렇다).
 * 종이 두께(아래 어두운 선·위 밝은 선)를 「원래 모양 XOR 옮긴 모양」으로 오려 내는 데 쓴다.
 */
export function shiftPath(d: string, dy: number): string {
  const out: string[] = []
  const re = /([MLCQSTVHZmlcqstvhz])([^MLCQSTVHZmlcqstvhz]*)/g
  let m: RegExpExecArray | null
  while ((m = re.exec(d))) {
    const cmd = m[1].toUpperCase()
    const nums = (m[2].match(/-?\d*\.?\d+(?:e-?\d+)?/gi) ?? []).map(Number)
    if (cmd === 'Z') { out.push('Z'); continue }
    if (cmd === 'H') { out.push('H' + nums.map(f).join(' ')); continue }
    if (cmd === 'V') { out.push('V' + nums.map((n) => f(n + dy)).join(' ')); continue }
    out.push(cmd + nums.map((n, i) => f(i % 2 ? n + dy : n)).join(' '))
  }
  return out.join('')
}

/** 앞·가운데 조각의 결 무늬 넷 — 색종이마다 결의 방향이 다르다(PaperDefs 가 정의). pc-grain 은 큰 바탕·먼 층의 고운 섬유. */
export const GRAINS = ['pc-grain-n', 'pc-grain-h', 'pc-grain-v', 'pc-grain-d'] as const
/** 흰·거의 흰 종이 색인가(토큰 --pc-paper · 흰색 계열 hex · white). */
export function isWhitePaper(fill: string): boolean {
  const f = fill.trim().toLowerCase()
  if (f.includes('--pc-paper') || f === 'white' || f.includes('--pc-edge-light')) return true
  const m = f.match(/^#([0-9a-f]{6})$/)
  if (!m) return false
  const n = parseInt(m[1], 16)
  return Math.min((n >> 16) & 255, (n >> 8) & 255, n & 255) >= 0xe0
}

/** 칠한 색 → 결 무늬(같은 색종이는 같은 결). */
export function grainOf(fill: string): (typeof GRAINS)[number] | 'pc-grain' {
  // 흰·거의 흰 종이(보기 카드·꼬리표·책장·구름)는 고운 섬유(0.045) — 위의 그림·글이 깨끗이 읽힌다
  if (isWhitePaper(fill)) return 'pc-grain'
  let h = 0
  for (let i = 0; i < fill.length; i++) h = (h * 31 + fill.charCodeAt(i)) | 0
  return GRAINS[Math.abs(h) % GRAINS.length]
}

/**
 * 종이 한 조각 — 칠 + 결 + 종이 두께(위쪽 안 밝은 선 · 아래쪽 어두운 선, 약 2px) + 겹친 그림자.
 * edge=false 는 아주 작은 조각·무늬(두께를 그리면 지저분하다).
 * lift 가 있으면 바로 밑에 색 그림자(바탕을 어둡게 한 색)를 lift 만큼 내려 깐다 — 겹친 종이 두께.
 */
export function Piece({ d, fill, lift = 0, edge = true, className, opacity, grain }: { d: string; fill: string; lift?: number; edge?: boolean; className?: string; opacity?: number; grain?: boolean }) {
  const id = 'pcp' + useId().replace(/[^a-zA-Z0-9_-]/g, '')
  const showGrain = grain ?? (edge && lift >= 1)
  return (
    <g className={className} opacity={opacity}>
      {lift > 0 && <path d={d} fill={C.shade} opacity={0.34} transform={`translate(0 ${lift})`} />}
      <path d={d} fill={fill} />
      {showGrain && <path d={d} fill={`url(#${grainOf(fill)})`} className="pc-grain-fill" />}
      {edge && (
        <>
          <clipPath id={id}><path d={d} /></clipPath>
          <path d={`${d}${shiftPath(d, 1.6)}`} fillRule="evenodd" fill="var(--pc-edge-light, rgba(255,255,255,0.62))" clipPath={`url(#${id})`} className="pc-edge-top" />
          <path d={`${d}${shiftPath(d, -2)}`} fillRule="evenodd" fill="var(--pc-edge-dark, rgba(42,35,64,0.26))" clipPath={`url(#${id})`} className="pc-edge-bottom" />
        </>
      )}
    </g>
  )
}

/** 땅에 닿는 그림자 — 또렷한 안쪽 + 옅은 바깥(색 그림자, 검정 아님). */
export function Contact({ cx, cy, rx, ry = 4 }: { cx: number; cy: number; rx: number; ry?: number }) {
  return (
    <g className="pc-contact">
      <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill={C.shade} opacity={0.2} />
      <ellipse cx={cx} cy={cy - ry * 0.25} rx={rx * 0.78} ry={ry * 0.55} fill={C.shade} opacity={0.42} />
    </g>
  )
}

/** 서 있는 것의 접힌 받침 — 발치 뒤로 접혀 나온 진한 종이 띠 + 접힌 금. y = 받침 윗변(발 높이 조금 위). */
export function FoldBase({ cx, y, w, h = 7 }: { cx: number; y: number; w: number; h?: number }) {
  const t = cut([[cx - w / 2, y], [cx + w / 2, y], [cx + w / 2 + h * 0.9, y + h], [cx - w / 2 - h * 0.9, y + h]], Math.round(cx * 7 + y), 0.4)
  return (
    <g className="pc-fold-base" data-part="base">
      <path d={t} fill={C.base} />
      <path d={t} fill="url(#pc-grain-h)" className="pc-grain-fill" />
      <path d={`M${f(cx - w / 2 - h * 0.25)} ${f(y + h * 0.3)} L${f(cx + w / 2 + h * 0.25)} ${f(y + h * 0.3)}`} stroke={C.baseDeep} strokeWidth={1.2} strokeLinecap="round" />
      <path d={`M${f(cx - w / 2 - h * 0.9)} ${f(y + h - 0.6)} L${f(cx + w / 2 + h * 0.9)} ${f(y + h - 0.6)}`} stroke={C.baseDeep} strokeWidth={1.4} strokeLinecap="round" opacity={0.8} />
    </g>
  )
}

/**
 * 모든 원화의 바깥 틀 — data-papercut-art / data-style="papercut" · viewBox 고정 · 높이 = size.
 * 게임 그림이 켜져 있고(PapercutRoot) 이 이름의 그림이 있으면 안쪽을 그림 한 장(<image>)으로 바꿔 끼운다 — 틀·이름·viewBox·기준점은 그대로.
 * raster: 그림 변형 키(핍 자세·구름 모양 등). anchor: 땅에 서는 것은 아래 가운데, 떠 있는 것은 가운데.
 */
export function ArtSvg({ name, w, h, size, defaultSize = 120, className, title, children, extra, raster, anchor = 'bottom-center', overlay, stack }: ArtProps & {
  name: string
  w: number
  h: number
  defaultSize?: number
  children?: ReactNode
  extra?: Record<string, string | undefined>
  raster?: string | number | null
  anchor?: 'bottom-center' | 'center'
  /** 그림 위에 얹을 것(깃발 천의 낱말 그림 등) — 그림일 때만 그린다 */
  overlay?: ReactNode
  /** 번갈아 보일 변형들(핍 입 셋) — 미리 겹쳐 두고 보이기만 바꾼다. 그림을 갈아 끼우면 새 그림이 풀리는 동안 한 프레임 비었다(r3 모션 채점: 고르기 20초에 핍 사라짐 29번) */
  stack?: readonly string[]
}) {
  const height = size ?? defaultSize
  const img = useArtRaster(name, raster)
  const layers = useArtRasters(name, stack)
  if (img) {
    return (
      <svg
        className={`pc-art pc-art-raster${className ? ` ${className}` : ''}`}
        data-papercut-art={name}
        data-style="papercut"
        data-raster={img.key}
        viewBox={`0 0 ${w} ${h}`}
        height={height}
        width={Math.round((height * w) / h)}
        role={title ? 'img' : undefined}
        aria-label={title}
        aria-hidden={title ? undefined : true}
        focusable="false"
        style={{ ['--pc-art-h' as string]: height }}
        {...extra}
      >
        {title && <title>{title}</title>}
        {(layers.some(l => l.key === img.key) ? layers : [img, ...layers]).map(l => (
          <image
            key={l.key}
            className="pc-raster"
            href={l.src}
            x={0}
            y={0}
            width={w}
            height={h}
            preserveAspectRatio={anchor === 'center' ? 'xMidYMid meet' : 'xMidYMax meet'}
            visibility={l.key === img.key ? undefined : 'hidden'}
            data-shown={l.key === img.key || undefined}
          />
        ))}
        {overlay}
      </svg>
    )
  }
  return (
    <svg
      className={`pc-art${className ? ` ${className}` : ''}`}
      data-papercut-art={name}
      data-style="papercut"
      viewBox={`0 0 ${w} ${h}`}
      height={height}
      width={Math.round((height * w) / h)}
      role={title ? 'img' : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      focusable="false"
      style={{ ['--pc-art-h' as string]: height }}
      {...extra}
    >
      {title && <title>{title}</title>}
      <g className="pc-art-shadow">{children}</g>
    </svg>
  )
}
