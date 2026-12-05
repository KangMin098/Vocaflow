// packages/library-pipeline/src/textbook/series-defs/accents.ts
//
// **브랜드 hue · 시리즈 accent 측정 표** — 정하는 자는 `series-ink.ts` 의 거리·대비 자다(눈대중 금지).
// 기존 세 시리즈(#2E7D5A · #8B5CF6 · #B5803A)는 여기 두지 않는다 — 그 색은 바꾸지 않는다.
//
// ── 측정 (2026-12-05 · 팀원 G · REVIEW-1·REVIEW-2 「색」 반영) ──────────────
// 자: `seriesInk`(대비 5.4~12.5 로 명도를 푸는 램프) · `rgbDistance` · `contrastRatio`(종이 #F4F0E9).
// 깊이 표본: `seriesInk(accent, k, 5)` 의 k = 1·3·5 → 램프 t = 0 · 0.5 · 1.
// accent 는 그 (hue, 채도) 의 t=0 잉크 hex 라 종이 대비가 5.3~5.5:1 이다 — 노랑·주황(56·72°)도
//   이 대비에서는 저절로 황토·올리브 갈색이 된다(#686400 · #546A13).
//
// **브랜드 hue 규칙**(REVIEW-2 · 회귀 `accents.test.ts`):
//   · 15 브랜드 hue 가 모두 다르고 서로 ≥ 15° · 같은 구간끼리 ≥ 40°
//   · 기존 세 시리즈(153.4° · 258.3° · 34.1°)와 ≥ 20°
//   · 한 브랜드 두 시리즈의 accent hue 차 ≤ 15°
// 배치: 미취학 따뜻한 색(적·황토·자홍) → 초등 올리브·초록·적 → 중등 초록·청록·파랑
//   → 고등 청록·남색·보라 → 수능 파랑·자주·자홍. 시작값을 이 순서로 두고 규칙을 강제 조건으로
//   브랜드 hue(±8°/걸음) · 시리즈 오프셋(±7°) · 채도(0.22~1.0)를 담금질로 풀었다(6회 재시작 · 회당
//   40,000 걸음). 목적 = 같은 매대(같은 구간 + 기존 세 색) 거리의 최소를 키운다.
//
// ⚠️ 31색 전부를 모든 깊이에서 24 이상 떼는 것은 불가능하다(같은 깊이 = 같은 휘도 · 최선 16.0).
//   기준은 「같은 매대」로 잰다: 표지 면(t=0) ≥ 24 · 모든 깊이 ≥ 16. 31색 전체는 표지 면 ≥ 12.
//   실측 최소: 같은 매대 t=0 36.2 · 같은 매대 모든 깊이 16.1 · 전체 t=0 12.5.

import type { BrandId } from '../brand-catalog'

export const BRAND_HUE: Readonly<Record<BrandId, number>> = {
  vocaflow: 153, // 기존 #2E7D5A 의 hue — 이 표의 탐색 대상이 아니다(기존 세 색 153.4·258.3·34.1°)
  dot: 12,
  sprout: 56,
  nest: 322,
  pebble: 72,
  kite: 114,
  acorn: 355,
  compass: 132,
  keystone: 175,
  anchor: 222,
  summit: 191,
  axis: 237,
  prime: 279,
  apex: 207,
  zenith: 295,
  sprint: 339,
}

export type NewSeriesId =
  | 'dot-phonics'
  | 'dot-spelling'
  | 'sprout-words'
  | 'nest-sentence'
  | 'pebble-reading'
  | 'pebble-bridge'
  | 'kite-grammar'
  | 'kite-writing'
  | 'acorn-voca'
  | 'acorn-voca-recall'
  | 'compass-reading'
  | 'compass-prep'
  | 'keystone-grammar'
  | 'keystone-writing'
  | 'anchor-voca'
  | 'anchor-voca-recall'
  | 'summit-reading'
  | 'summit-logic'
  | 'axis-syntax'
  | 'axis-grammar'
  | 'prime-voca'
  | 'prime-voca-recall'
  | 'apex-reading'
  | 'apex-logic'
  | 'zenith-grammar'
  | 'zenith-voca'
  | 'sprint-mini'
  | 'sprint-peak'

export const NEW_SERIES_ACCENT: Readonly<Record<NewSeriesId, string>> = {
  'dot-phonics': '#7E5950',
  'dot-spelling': '#C51000',
  'sprout-words': '#686400',
  'nest-sentence': '#B41489',
  'pebble-reading': '#546A13',
  'pebble-bridge': '#626440',
  'kite-grammar': '#007202',
  'kite-writing': '#306F25',
  'acorn-voca': '#C11529',
  'acorn-voca-recall': '#A04450',
  'compass-reading': '#256F2B',
  'compass-prep': '#007124',
  'keystone-grammar': '#146C6F',
  'keystone-writing': '#436869',
  'anchor-voca': '#2F5EBA',
  'anchor-voca-recall': '#0055E6',
  'summit-reading': '#006C76',
  'summit-logic': '#2C6883',
  'axis-syntax': '#5A55B7',
  'axis-grammar': '#454FDE',
  'prime-voca': '#745686',
  'prime-voca-recall': '#9430BF',
  'apex-reading': '#155FBF',
  'apex-logic': '#11679C',
  'zenith-grammar': '#9D359F',
  'zenith-voca': '#AC09B1',
  'sprint-mini': '#BB2145',
  'sprint-peak': '#904D61',
}
