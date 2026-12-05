// packages/library-pipeline/src/textbook/series-defs/accents.ts
//
// **브랜드 hue · 시리즈 accent 측정 표** — 정하는 자는 `series-ink.ts` 의 거리·대비 자다(눈대중 금지).
// ⚠️ 이 파일은 리드가 잡은 **임시 고른 간격 값**이고, 색 담당(팀원 G)이 측정해 덮어쓴다.
// 기존 세 시리즈(#2E7D5A · #8B5CF6 · #B5803A)는 여기 두지 않는다 — 그 색은 바꾸지 않는다.

import type { BrandId } from '../brand-catalog'

export const BRAND_HUE: Readonly<Record<BrandId, number>> = {
  vocaflow: 0,
  dot: 23,
  sprout: 45,
  nest: 68,
  pebble: 90,
  kite: 113,
  acorn: 135,
  compass: 158,
  keystone: 180,
  anchor: 203,
  summit: 225,
  axis: 248,
  prime: 270,
  apex: 293,
  zenith: 315,
  sprint: 338,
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
  'dot-phonics': 'hsl(0 55% 42%)',
  'dot-spelling': 'hsl(13 55% 42%)',
  'sprout-words': 'hsl(26 55% 42%)',
  'nest-sentence': 'hsl(39 55% 42%)',
  'pebble-reading': 'hsl(51 55% 42%)',
  'pebble-bridge': 'hsl(64 55% 42%)',
  'kite-grammar': 'hsl(77 55% 42%)',
  'kite-writing': 'hsl(90 55% 42%)',
  'acorn-voca': 'hsl(103 55% 42%)',
  'acorn-voca-recall': 'hsl(116 55% 42%)',
  'compass-reading': 'hsl(129 55% 42%)',
  'compass-prep': 'hsl(141 55% 42%)',
  'keystone-grammar': 'hsl(154 55% 42%)',
  'keystone-writing': 'hsl(167 55% 42%)',
  'anchor-voca': 'hsl(180 55% 42%)',
  'anchor-voca-recall': 'hsl(193 55% 42%)',
  'summit-reading': 'hsl(206 55% 42%)',
  'summit-logic': 'hsl(219 55% 42%)',
  'axis-syntax': 'hsl(231 55% 42%)',
  'axis-grammar': 'hsl(244 55% 42%)',
  'prime-voca': 'hsl(257 55% 42%)',
  'prime-voca-recall': 'hsl(270 55% 42%)',
  'apex-reading': 'hsl(283 55% 42%)',
  'apex-logic': 'hsl(296 55% 42%)',
  'zenith-grammar': 'hsl(309 55% 42%)',
  'zenith-voca': 'hsl(321 55% 42%)',
  'sprint-mini': 'hsl(334 55% 42%)',
  'sprint-peak': 'hsl(347 55% 42%)',
}
