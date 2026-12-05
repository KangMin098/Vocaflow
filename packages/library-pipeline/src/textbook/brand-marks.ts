// packages/library-pipeline/src/textbook/brand-marks.ts
//
// **브랜드 표식 — 이름이 곧 도형인 기하 표식 15개(2026-12-05 · REVIEW-3 3).**
//
// 학교급 브랜드 표지가 색만 다르고 구성이 같았다. 흑백으로 인쇄하면 전부 같은 책이다.
// 그래서 브랜드마다 **이름에서 나온 도형 하나**를 윗면(종이 판)에 크게 놓는다.
//
// ── 한 벌의 규칙 ─────────────────────────────────────────────────────
// · 100×100 좌표 · **선 굵기 하나(MARK_STROKE)** · 둥근 끝 · 도형 세 개 이하 · 단색(currentColor 대신
//   부르는 쪽이 준 색 하나). 채움을 쓰면 그 색 그대로 — 그라디언트·그림자·투명도 없음.
// · 이미지·외부 글꼴 없음 — 문자열 SVG 라서 매대(React)와 조판기(Node)가 같은 표식을 쓴다.
// · 15개가 흑백에서 갈리도록 **실루엣**을 나눴다: 원형(Dot · Compass · Nest) · 세로형(Sprout · Anchor ·
//   Acorn) · 쌓기(Pebble) · 각형(Kite · Apex · Summit · Keystone) · 격자/축(Prime · Axis) · 지평선(Zenith) ·
//   가로 운동(Sprint). 같은 무리 안에서는 채움 위치(점 · 바늘 · 쐐기 · 꼭짓점)가 다르다.
// · 한 브랜드의 두 시리즈는 같은 표식 — 시리즈는 표지의 시리즈 낱말(`short`)이 가른다.

import type { BrandId } from './brand-catalog'

/** 표식의 유일한 선 굵기(100 좌표 기준). */
export const MARK_STROKE = 6

/** 표식을 갖는 브랜드 — `vocaflow`(기존 세 시리즈)는 표식이 없다(기존 표지 불변). */
export type MarkedBrandId = Exclude<BrandId, 'vocaflow'>

interface Prim {
  /** SVG 요소 하나. `{S}` 는 선 색, `{F}` 는 채움 색 자리. */
  el: string
}

const line = (d: string): Prim => ({ el: `<path d="${d}" fill="none" stroke="{S}"/>` })
const solid = (d: string): Prim => ({ el: `<path d="${d}" fill="{F}" stroke="{S}"/>` })
const ring = (cx: number, cy: number, r: number): Prim => ({
  el: `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="{S}"/>`,
})
const disc = (cx: number, cy: number, r: number): Prim => ({
  el: `<circle cx="${cx}" cy="${cy}" r="${r}" fill="{F}" stroke="{S}"/>`,
})

export interface BrandMarkDef {
  /** 이름 → 도형 한 줄. 보고·도움말에 쓴다. */
  reading: string
  prims: readonly Prim[]
}

/** 15 브랜드의 표식. 도형 수는 회귀가 센다(≤ 3). */
export const BRAND_MARKS: Readonly<Record<MarkedBrandId, BrandMarkDef>> = {
  // ── 미취학 ──
  dot: {
    reading: 'Dot — 속이 찬 큰 점 하나와 그것을 둘러싼 고리(첫 글자를 짚는 점)',
    prims: [ring(50, 50, 40), disc(50, 50, 17)],
  },
  sprout: {
    reading: 'Sprout — 줄기 하나에 떡잎 두 장',
    prims: [line('M50 92 V48'), line('M50 50 C46 26 26 18 10 24 C16 42 32 54 50 50 Z'), line('M50 50 C54 30 72 20 90 26 C84 44 68 54 50 50 Z')],
  },
  nest: {
    reading: 'Nest — 위로 열린 겹친 호 셋(둥지)',
    prims: [line('M8 40 A42 42 0 0 0 92 40'), line('M22 40 A28 28 0 0 0 78 40'), line('M36 40 A14 14 0 0 0 64 40')],
  },
  // ── 초등 ──
  pebble: {
    reading: 'Pebble — 크기가 줄며 쌓인 조약돌 셋',
    prims: [line('M10 80 C10 64 90 64 90 80 C90 94 10 94 10 80 Z'), line('M22 55 C22 42 78 42 78 55 C78 67 22 67 22 55 Z'), line('M34 30 C34 18 66 18 66 30 C66 41 34 41 34 30 Z')],
  },
  kite: {
    reading: 'Kite — 마름모 연과 꺾인 꼬리',
    prims: [line('M42 6 L70 34 L42 70 L14 34 Z'), line('M14 34 H70 M42 6 V70'), line('M42 70 L52 80 L44 88 L58 96')],
  },
  acorn: {
    reading: 'Acorn — 찬 깍정이 · 열린 열매 · 꼭지',
    prims: [solid('M14 42 C14 22 86 22 86 42 Z'), line('M22 42 C22 72 40 92 50 94 C60 92 78 72 78 42'), line('M50 24 C50 14 56 8 62 6')],
  },
  // ── 중등 ──
  compass: {
    reading: 'Compass — 나침반 테와 남북을 가리키는 찬 바늘',
    prims: [ring(50, 50, 42), solid('M50 14 L60 50 L50 86 L40 50 Z')],
  },
  keystone: {
    reading: 'Keystone — 두 기둥의 아치와 꼭대기 찬 쐐기돌',
    prims: [line('M10 94 V50 A40 40 0 0 1 90 50 V94'), line('M30 94 V52 A20 20 0 0 1 70 52 V94'), solid('M40 10 H60 L56 32 H44 Z')],
  },
  anchor: {
    reading: 'Anchor — 고리 · 자루 · 굽은 팔(닻)',
    prims: [ring(50, 15, 9), line('M50 24 V92 M32 40 H68'), line('M12 62 C14 82 34 92 50 92 C66 92 86 82 88 62')],
  },
  // ── 고등 ──
  summit: {
    reading: 'Summit — 두 봉우리 능선과 정상 깃점',
    prims: [line('M4 90 L32 46 L46 64 L66 18 L96 90'), disc(66, 8, 5)],
  },
  axis: {
    reading: 'Axis — 수평·수직 두 축이 만나는 원점(찬 사각)',
    prims: [line('M6 50 H94'), line('M50 6 V94'), solid('M42 42 H58 V58 H42 Z')],
  },
  prime: {
    reading: 'Prime — 네모 격자 한 칸만 찬 「으뜸」 칸',
    prims: [line('M8 8 H92 V92 H8 Z'), line('M8 50 H92 M50 8 V92'), solid('M8 8 H50 V50 H8 Z')],
  },
  // ── 수능 ──
  apex: {
    reading: 'Apex — 큰 삼각형과 꼭짓점의 찬 점',
    prims: [line('M50 18 L92 92 H8 Z'), disc(50, 14, 10)],
  },
  zenith: {
    reading: 'Zenith — 지평선 위 하늘 호와 천정의 찬 점',
    prims: [line('M4 86 H96'), line('M14 86 A36 36 0 0 1 86 86'), disc(50, 22, 11)],
  },
  sprint: {
    reading: 'Sprint — 길이가 줄어드는 가속선 셋과 앞으로 꺾인 화살촉',
    prims: [line('M6 30 H54 M18 50 H62 M30 70 H54'), line('M66 18 L94 50 L66 82')],
  },
}

/** 이 브랜드가 표식을 갖는가. */
export function hasBrandMark(id: string | undefined | null): id is MarkedBrandId {
  return id != null && Object.prototype.hasOwnProperty.call(BRAND_MARKS, id)
}

/**
 * 표식을 `<g>` 문자열로. 좌표는 (x, y) 왼쪽 위 · 한 변 `size`.
 * 선 굵기는 크기와 비례한다 — 100 좌표의 MARK_STROKE 가 그대로 줄고 는다.
 */
export function brandMarkSvg(id: MarkedBrandId, x: number, y: number, size: number, color: string): string {
  const def = BRAND_MARKS[id]
  const k = size / 100
  const body = def.prims.map((p) => p.el.replace(/\{S\}/g, color).replace(/\{F\}/g, color)).join('')
  return (
    `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${k.toFixed(4)})"` +
    ` stroke-width="${MARK_STROKE}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">` +
    body +
    `</g>`
  )
}
