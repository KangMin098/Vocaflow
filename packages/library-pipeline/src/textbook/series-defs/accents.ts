// packages/library-pipeline/src/textbook/series-defs/accents.ts
//
// **브랜드 hue · 시리즈 accent 측정 표** — 정하는 자는 `series-ink.ts` 의 거리·대비 자다(눈대중 금지).
// 기존 세 시리즈(#2E7D5A · #8B5CF6 · #B5803A)는 여기 두지 않는다 — 그 색은 바꾸지 않는다.
//
// ── 측정 (2026-12-05 · 팀원 G · REVIEW-1 「A. 색」 반영) ──────────────────
// 자: `seriesInk`(대비 5.4~12.5 로 명도를 푸는 램프) · `rgbDistance` · `contrastRatio`(종이 #F4F0E9).
// 깊이 표본: `seriesInk(accent, k, 5)` 의 k = 1·3·5 → 램프 t = 0 · 0.5 · 1.
// accent 는 그 (hue, 채도) 의 t=0 잉크 hex 라 종이 대비가 5.3~5.5:1 이다.
//
// **브랜드 hue 규칙**(회귀 `accents.test.ts`):
//   · 같은 구간 브랜드끼리 ≥ 40° · 이웃 구간 브랜드끼리 ≥ 25°
//   · 기존 세 시리즈(153.4° · 258.3° · 34.1°)는 전 학령이라 모든 매대에 서므로 「같은 구간」 자 40° 로 잰다
//   · 한 브랜드 두 시리즈의 accent hue 차 ≤ 15°
// 기존 세 색에서 40° 떨어진 곳은 세 호뿐이다: [74.1, 113.4] · [193.4, 218.3] · [298.3, 354.1].
//   노랑·주황(40~70°)은 #B5803A(34.1°)에 붙어 채도·명도를 내려도 hue 규칙으로 못 산다 — 그래서
//   올리브(75°)까지만 쓴다. 가운데 호는 폭이 24.9° 라 이웃 구간이 둘 다 쓰면 25° 를 못 지킨다.
//   그래서 두 배치를 번갈아 쓴다(구간이 색상대를 나눠 갖는 배치):
//     P(미취학·중등·수능) = 올리브 75° · 자주 299° · 적색 353°
//     Q(초등·고등)       = 초록 113° · 청록 205° · 자홍 326°
//   같은 구간 최소 hue 차: P 54° · Q 92°. 이웃 구간 최소: 27°(299↔326 · 326↔353).
// 시리즈 accent: 브랜드 hue ± 7.5° 안의 오프셋 + 채도(0.22~1.0)를 담금질로 풀었다(4회 재시작 · 회당
//   25,000 걸음 · acorn-voca-recall 만 hue 차 15° 를 맞추려 따로 재탐색). 목적 = 같은 매대(같은 구간 + 기존 세 색) 거리의 최소를 키운다.
//
// ⚠️ 31색 전부를 모든 깊이에서 24 이상 떼는 것은 불가능하다(같은 깊이 = 같은 휘도 · 최선 16.0).
//   기준은 「같은 매대」로 잰다: 표지 면(t=0) ≥ 24 · 모든 깊이 ≥ 16. 구간이 같은 hue 를 번갈아 쓰므로
//   31색 전체 표지 면 기준은 ≥ 8 이다(다른 매대라 함께 서지 않는다).
//   실측 최소: 같은 매대 t=0 42.2 · 같은 매대 모든 깊이 19.1 · 전체 t=0 9.8.

import type { BrandId } from '../brand-catalog'

export const BRAND_HUE: Readonly<Record<BrandId, number>> = {
  vocaflow: 153, // 기존 #2E7D5A 의 hue — 이 표의 탐색 대상이 아니다(기존 세 색 153.4·258.3·34.1°)
  dot: 75,
  sprout: 299,
  nest: 353,
  pebble: 113,
  kite: 205,
  acorn: 326,
  compass: 75,
  keystone: 299,
  anchor: 353,
  summit: 113,
  axis: 205,
  prime: 326,
  apex: 75,
  zenith: 299,
  sprint: 353,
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
  'dot-phonics': '#52692D',
  'dot-spelling': '#596900',
  'sprout-words': '#8A498A',
  'nest-sentence': '#BB2145',
  'pebble-reading': '#007200',
  'pebble-bridge': '#286F1C',
  'kite-grammar': '#0865A4',
  'kite-writing': '#336499',
  'acorn-voca': '#B72162',
  'acorn-voca-recall': '#845271',
  'compass-reading': '#546A13',
  'compass-prep': '#5C6641',
  'keystone-grammar': '#9E2CAD',
  'keystone-writing': '#7C5383',
  'anchor-voca': '#C70300',
  'anchor-voca-recall': '#9E4459',
  'summit-reading': '#0D7100',
  'summit-logic': '#2C6F25',
  'axis-syntax': '#0F698E',
  'axis-grammar': '#4D6478',
  'prime-voca': '#B4207B',
  'prime-voca-recall': '#9C426C',
  'apex-reading': '#566838',
  'apex-logic': '#506A05',
  'zenith-grammar': '#A60ABF',
  'zenith-voca': '#A52A9D',
  'sprint-mini': '#AD3A41',
  'sprint-peak': '#855555',
}
