// packages/library-pipeline/src/textbook/market-survey.ts
//
// **조사 분모** — 시중 시리즈를 학교급 × 칸으로 센 값.
//
// 출처: `docs/proposals/brand-portfolio-20261205/README.md` 2절 브랜드마다 적은
// 「참고한 시중 자리」(2026-12-05 조사 · 4·5절이 그 출처). 한 줄에 적힌 시중 시리즈 하나를
// 그 브랜드의 학교급 · 그 시리즈가 실제로 다루는 칸에 한 번 센다.
//
// ⚠️ **코퍼스 실측 분모(`MARKET_SERIES_TOTAL` 22 · `MARKET_SERIES_BY_KIND`)와 다른 수다.**
//   그쪽은 `scripts/textbook-corpus/market-series.mjs` 가 출판사 6곳 코퍼스에서 센 수이고,
//   이쪽은 브랜드를 설계하며 참고한 시중 목록을 센 수다. 이름을 갈라 두고 화면도 어느 쪽인지
//   `source: 'survey'` 로 적는다 — 둘을 더하거나 섞지 않는다.
//
// ⚠️ **못 센 칸은 null(못 잼)이다.** 0 이 아니다 — 「시장에 없다」가 아니라 「이 조사가 그 칸을
//   세지 않았다」는 뜻이다. 통합(`integrated`)·쓰기 단독(`writing`)·전 학령 칸은 조사 목록에
//   그 칸 전용 시리즈가 없어 null 로 둔다.
//   칸 이름은 시리즈 정의(series-defs/*.ts)가 쓰는 kind 에 맞췄다 — Apex·Compass 선행은 exam, Nest 는 writing.
//
// 칸을 가른 기준(README 의 브랜드 → 칸):
// - 미취학: Dot → phonics 3 · Sprout → vocab 2 · Nest(첫 문장 쓰기, 초등 천일문 · 초등영어 된다) → writing 2
// - 초등: Pebble → reading 3 · Kite → grammar 2 · Acorn → vocab 3
// - 중등: Compass → reading 2(리딩튜터 Junior · 1316 Reading) + exam 2(미리 수능 영어 · 첫단추) · Keystone → grammar 4(천일문 중등 GRAMMAR / WRITING 은 한 시리즈로 grammar)
//         · Anchor → vocab 3
// - 고등: Summit → reading 4 · Axis → syntax 1(천일문 입문/기본) + grammar 3(천일문 고등 GRAMMAR ·
//         Grammar Zone · RANK 77) · Prime → vocab 3
// - 수능: Apex → exam 4(수능 유형 독해 — 자이스토리 독해 · 수능특강 · SYNC 기본/실전 · 마더텅 기출)
//         · Zenith → grammar 1(어법끝) + vocab 2(어휘끝 수능 · 워드마스터 수능) · Sprint → exam 4(미니 모의)
// - Bricks Vocabulary 는 미취학·초등 두 줄에 함께 적혀 있어 두 칸에 각각 한 번 센다(학교급이 다른 칸이다).

import type { SchoolLevel } from './brand-catalog'

/** 조사 분모가 쓰는 칸. 코퍼스 분모의 `school`(내신)은 이 조사가 세지 않았다. */
export const MARKET_SURVEY_KINDS = [
  'reading',
  'vocab',
  'syntax',
  'phonics',
  'grammar',
  'writing',
  'integrated',
  'exam',
] as const

export type MarketSurveyKind = (typeof MARKET_SURVEY_KINDS)[number]

export const MARKET_SURVEY_SOURCE = {
  doc: 'docs/proposals/brand-portfolio-20261205/README.md',
  surveyedAt: '2026-12-05',
} as const

type Row = Readonly<Record<MarketSurveyKind, number | null>>

const NONE: Row = {
  reading: null,
  vocab: null,
  syntax: null,
  phonics: null,
  grammar: null,
  writing: null,
  integrated: null,
  exam: null,
}

/** 학교급 × 칸 조사 분모. null = 못 잼. */
export const MARKET_SURVEY_BY_LEVEL_KIND: Readonly<Record<SchoolLevel, Row>> = {
  미취학: { ...NONE, phonics: 3, vocab: 2, writing: 2 },
  초등: { ...NONE, reading: 3, grammar: 2, vocab: 3 },
  중등: { ...NONE, reading: 2, exam: 2, grammar: 4, vocab: 3 },
  고등: { ...NONE, reading: 4, syntax: 1, grammar: 3, vocab: 3 },
  수능: { ...NONE, exam: 8, grammar: 1, vocab: 2 },
  '전 학령': NONE,
}

/** 조사 분모 총수 — 센 칸만 더한다(null 은 0 이 아니라 합에서 빠진다). */
export const MARKET_SURVEY_TOTAL: number = Object.values(MARKET_SURVEY_BY_LEVEL_KIND).reduce(
  (n, row) => n + Object.values(row).reduce<number>((m, v) => m + (v ?? 0), 0),
  0,
)

function isSurveyKind(kind: string): kind is MarketSurveyKind {
  return (MARKET_SURVEY_KINDS as readonly string[]).includes(kind)
}

/** 한 칸의 조사 분모. 조사가 세지 않은 칸 · 모르는 kind 는 null. */
export function marketSurvey(kind: string, level: SchoolLevel): number | null {
  if (!isSurveyKind(kind)) return null
  return MARKET_SURVEY_BY_LEVEL_KIND[level]?.[kind] ?? null
}

/** 칸 하나를 학교급 전체에 걸쳐 더한 조사 분모. 모든 학교급이 null 이면 null. */
export function marketSurveyOfKind(kind: string): number | null {
  if (!isSurveyKind(kind)) return null
  let sum: number | null = null
  for (const row of Object.values(MARKET_SURVEY_BY_LEVEL_KIND)) {
    const v = row[kind]
    if (v != null) sum = (sum ?? 0) + v
  }
  return sum
}
