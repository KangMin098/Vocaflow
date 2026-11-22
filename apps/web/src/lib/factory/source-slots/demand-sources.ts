// apps/web/src/lib/factory/source-slots/demand-sources.ts
//
// 교재 원천의 수요원 목록. 계획 값이 코드·DB·설계 문서에 없으면 null(「계획 미정」) — 짓지 않는다.
// 2026-11-22 조사: 수요원은 (가) 학습지도 1 + (나) 시리즈 3(series-catalog.ts) · 기타 파이프라인 1(계획 미정). 브랜드는 시리즈와 1:1
// (Vocaflow Reading · Vocab · Syntax)이라 따로 세지 않는다. bank_product.kind 는 'type_practice' 하나뿐.
import type { SlotBand, SlotType } from './definition'

export type DemandSourceKind = 'map' | 'brand' | 'series' | 'pipeline'

export interface DemandSource {
  id: string
  name: string
  kind: DemandSourceKind
  /** 계획 권수. 없으면 null. */
  books: number | null
  passagesPerBook: number | null
  itemsPerBook: number | null
  bands: SlotBand[]
  /** 공장 유형(SLOT_TYPES 안). 'all' = 제한 없음 · null = 계획 미정. */
  types: SlotType[] | 'all' | null
  genres: string[] | null
  /** 다른 수요원과 같은 글을 같이 써도 되는가. 근거 없으면 null. */
  reuseWithOthers: boolean | null
  evidence: string[]
}

export const DEMAND_SOURCES_REV = 'demand-sources-1.0' as const

export const DEMAND_SOURCES: readonly DemandSource[] = [
  {
    id: 'learning_map',
    name: '학습지도 — 채울 칸의 유형 연습 교재',
    kind: 'map',
    books: null, // 칸 × BOOKS_PER_SLOT(2) 규칙 — 권수는 칸 수에서 나온다
    passagesPerBook: 16, // 꼭지 8 × 서로 다른 글 2문항 · 한 품목 안에 같은 글 두 번 없음
    itemsPerBook: 16,
    bands: ['hak1', 'hak2', 'top', 'below'],
    types: 'all',
    genres: null,
    reuseWithOthers: null,
    evidence: [
      'apps/web/src/lib/factory/source-slots/definition.ts:53-54 (BOOKS_PER_SLOT 2 · ITEMS_PER_BOOK 16)',
      'vocaflow-csat-redesign-20261114/F1_DESIGN_bank-skeleton.md:29 (2주 · 단원 2 · 꼭지 8 · 서로 다른 글의 2문항 = 16문항 · 같은 글 두 번 없음)',
      'supabase/migrations/20261116150200_bank_product.sql:13 (kind = type_practice 만)',
      'vocaflow-csat-redesign-20261114/_f/N_SOURCE_SLOTS.md:14 (수요원 (가) · DB bank_product open 41 · draft 4 · closed 84)',
    ],
  },
  {
    id: 'series_reading',
    name: 'Vocaflow Reading 시리즈(독해 7단)',
    kind: 'series',
    books: 7, // SERIES_SPINE 7단 = 7권(1~2단은 초등 — 자리표 수준 밖)
    passagesPerBook: null,
    itemsPerBook: 60,
    bands: ['below', 'hak1', 'hak2', 'top'],
    // 단 3~7의 유형 중 SLOT_TYPES 에 있는 것. 'order' 는 order_choice 로 읽었다.
    types: [
      'topic', 'main_point', 'claim', 'title', 'summary', 'blank', 'implication', 'content_match',
      'vocab_choice', 'grammar_choice', 'irrelevant', 'order_choice', 'insert', 'long_reference', 'purpose', 'mood',
    ],
    genres: null,
    reuseWithOthers: null,
    evidence: [
      'packages/library-pipeline/src/textbook/series.ts:160-330 (SERIES_SPINE 7단 · 단별 유형 · 5단 고1 · 6단 고2 · 7단 고3/수능)',
      'packages/library-pipeline/src/textbook/series-catalog.ts:28 (ITEMS_PER_VOLUME 60 = 20단원 × 3문항)',
      'packages/library-pipeline/src/textbook/series-catalog.ts:162-180',
    ],
  },
  {
    id: 'series_vocab',
    name: 'Vocaflow Vocab 시리즈(어휘 6단)',
    kind: 'series',
    books: 6,
    passagesPerBook: null,
    itemsPerBook: 60,
    bands: ['below', 'hak1', 'hak2', 'top'],
    types: ['vocab_choice'], // unit_vocab · blank_word 는 자리표 유형 밖
    genres: null,
    reuseWithOthers: null,
    evidence: [
      'packages/library-pipeline/src/textbook/series-catalog.ts:112-122 (V2~V7 · vocab_choice · unit_vocab · blank_word)',
      'packages/library-pipeline/src/textbook/series-catalog.ts:28 (60문항/권)',
    ],
  },
  {
    id: 'series_syntax',
    name: 'Vocaflow Syntax 시리즈(구문 6단)',
    kind: 'series',
    books: 6,
    passagesPerBook: null,
    itemsPerBook: 60,
    bands: ['below', 'hak1', 'hak2', 'top'],
    types: ['grammar_choice'], // grammar_fix · unit_grammar · word_order 는 자리표 유형 밖
    genres: null,
    reuseWithOthers: null,
    evidence: [
      'packages/library-pipeline/src/textbook/series-catalog.ts:129-139 (V2~V7 · grammar_choice · grammar_fix · unit_grammar · word_order)',
      'packages/library-pipeline/src/textbook/series-catalog.ts:28 (60문항/권)',
    ],
  },
  {
    id: 'other_pipeline',
    name: '기타 파이프라인 · 시중 교재 전체를 덮는 교재',
    kind: 'pipeline',
    books: null,
    passagesPerBook: null,
    itemsPerBook: null,
    bands: [],
    types: null,
    genres: null,
    reuseWithOthers: null,
    evidence: [
      'vocaflow-csat-redesign-20261114/_f/N_SOURCE_SLOTS.md:18 (수요원 (나-4) — 코드 · DB 에 계획 값 없음)',
      'vocaflow-csat-redesign-20261114/F0_PROGRAM_factory-redesign.md:61 (시중 교재 종류마다 같은 쓰임의 품목)',
    ],
  },
] as const
