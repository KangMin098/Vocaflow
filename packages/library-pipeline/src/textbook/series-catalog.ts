// packages/library-pipeline/src/textbook/series-catalog.ts
//
// **상품 라인 정본 — 시리즈가 여럿이다.**
//
// ── 왜 이 파일이 필요한가 (실측 2026-09-06) ──────────────────────────
// 카탈로그가 오래 (유형 × 학령) 42칸 격자를 그렸는데, **시장은 그 축으로 안 판다.**
// 서점에서 파는 것은 「독해 고1」이 아니라 **「리딩튜터 주니어 Level 2」** 이고,
// 한 브랜드가 학령 전체를 계단으로 잇는다.
//
// 코퍼스 실측(`scripts/textbook-corpus/market-series.mjs`):
//   시리즈 **22개** · 출판사 6곳 — NE능률 한 곳이 13개를 굴린다.
//   유형별로는 독해 16 · 어휘 3 · 구문 2 · 내신 1.
//
// 우리는 **시리즈가 하나**다(`SERIES_SPINE` = Vocaflow Reading 7단). 그래서 어휘 28.8만 ·
// 구문 15.4만 문항이 담길 책이 없다 — 카탈로그가 「담을 책이 없는 재고 11칸」으로 세는 그 수다.
// 막힌 것은 생산이 아니라 **상품 정의**이고, 이 파일이 그 자리다.
//
// ⚠️ **여기 있는 수는 전부 실측이다.** 재고는 `textbook_shelf_inventory()` 에서 그날 읽었고,
//   시장 시리즈 수는 코퍼스 리포트에서 왔다. 짐작으로 단을 만들면 화면이 "낼 수 있다" 고
//   말한 뒤 조판이 빈 권을 낸다 — 이 저장소가 이미 겪은 사고다.

import type { BrandId } from './brand-catalog'
import { colorsLight } from '@vocaflow/design-tokens'
import { audienceRung } from './series-defs/rung'
import { MARKET_SURVEY_TOTAL } from './market-survey'
import { SERIES_BRAND, SERIES_SPINE, type SeriesItemType, type SeriesRung } from './series'
import type { NewSeriesId } from './series-defs/accents'
import { CSAT_SERIES } from './series-defs/csat'
import { ELEMENTARY_SERIES } from './series-defs/elementary'
import { HIGH_SERIES } from './series-defs/high'
import { MIDDLE_SERIES } from './series-defs/middle'
import { PRESCHOOL_SERIES } from './series-defs/preschool'
// 타입만 가져온다 — `series-lifecycle` 은 이 파일의 `MARKET_SERIES_TOTAL` 을 값으로 쓴다.
// `import type` 은 컴파일에서 지워지므로 런타임 순환이 생기지 않는다(값으로 바꾸면 생긴다).
import type { SeriesIntent, SeriesOrigin } from './series-lifecycle'

/** 한 권에 드는 문항 수. 조판 기록 실측(20단원 × 3문항). */
const ITEMS_PER_VOLUME = 60

/** 기존 세 시리즈 + 브랜드 포트폴리오 28 시리즈(2026-12-05, `series-defs/`). */
export type SeriesId = 'reading' | 'vocab' | 'syntax' | 'everyen-play' | NewSeriesId

export interface SeriesDef {
  id: SeriesId
  /**
   * **시리즈 이름** — 표지와 판권면이 그대로 쓴다. 필드 이름이 `brand` 인 것은 역사다:
   * 조판·`brand_fingerprint`·이미 낸 19권이 이 값에 묶여 있어 뜻을 바꾸지 않는다.
   * 브랜드(층)는 `brandId` → `brand-catalog.ts`.
   */
  brand: string
  /** 이 시리즈가 속한 브랜드 — `BRAND_CATALOG`. 시리즈 이름은 브랜드 이름으로 시작한다. */
  brandId: BrandId
  /** 표지 짧은 이름(대문자 한 낱말 — 「PHONICS」). 없으면 표지가 시리즈 이름을 쓴다. */
  short?: string
  /** 이 시리즈가 답하는 학습자의 물음. 카탈로그 카드 부제. */
  question: string
  /**
   * 이 시리즈가 겨루는 **시장 시리즈 수** — 코퍼스 실측.
   * 분모다: 「우리 1 / 시장 16」처럼 읽는다.
   */
  marketSeries: number | null
  /** 시장에서 이 자리를 차지한 브랜드 몇 개. 이름은 근거지 목표가 아니다. */
  marketExamples: readonly string[]
  rungs: readonly SeriesRung[]
  /**
   * 표지 색 계열 — **시리즈를 눈으로 가르는 유일한 축**이다.
   * 한 매대에 여러 시리즈를 놓았을 때 색이 같으면 같은 책으로 읽힌다.
   */
  accent: string
  /**
   * 시장에서 이 시리즈가 앉는 **칸**. 시장 분모(`MARKET_SERIES_BY_KIND`)와 짝이 맞는 키다.
   * id 와 같아 보이지만 다른 축이다 — 독해 시리즈를 둘 낼 날 id 는 갈리고 kind 는 같다.
   */
  kind: string
  /**
   * 사람이 정한 **뜻** — 낼 생각인가 · 계속 내는가 · 접었는가.
   *
   * ⚠️ 여기에 「팔린다」를 적지 않는다. 그것은 조판 기록이 답하는 물음이고, 상수로 두면
   *   찍은 뒤에도 안 바뀐다 — 실측 2026-09-23 에 학습자 서가와 광고 번들이 그렇게 틀렸다.
   *   생애 자리는 `judgeLifecycle()` 이 실측에서 고른다(`series-lifecycle.ts`).
   */
  intent: SeriesIntent
  /** 왜 이 시리즈가 생겼는가 — 계기 · 그때의 근거 · 날짜. 근거 없이는 못 적는다. */
  origin: SeriesOrigin
  /** `intent: 'retired'` 면 접은 이유. 아니면 null. */
  retiredWhy: string | null
}

/* ───────────────────── 어휘·구문 시리즈의 계단 ───────────────────── */

/**
 * 계단 하나를 만든다 — **재고가 있는 밴드만 넘긴다.**
 *
 * `SERIES_SPINE` 의 학령 이름을 그대로 빌린다. 눈금이 둘이면 반드시 갈리고,
 * 그 갈림은 조판과 화면이 다른 계단을 말할 때 드러난다(`series.ts` 머리말 참조).
 */
function rungFrom(step: number, brand: string, suffix: string, types: SeriesItemType[], rationale: string): SeriesRung {
  const base = SERIES_SPINE.find((r) => r.step === step)
  if (!base) throw new Error(`사다리에 ${step}단이 없다 — 학령 눈금은 series.ts 가 정본이다`)
  return {
    step,
    vLevels: [...base.vLevels],
    schoolBand: base.schoolBand,
    volumeTitle: `${brand} ${suffix}`,
    types,
    rationale,
  }
}

export { audienceRung } from './series-defs/rung'

const VOCAB_BRAND = 'everyEn Vocab'
const SYNTAX_BRAND = 'everyEn Syntax'

/** 계단 이름 — 시장이 쓰는 말(Starter/Basic/…)을 따른다. 새 말을 지으면 매대에서 안 읽힌다. */
const SUFFIX: Record<number, string> = {
  2: 'Starter',
  3: 'Basic',
  4: 'Intermediate',
  5: 'Advanced',
  6: 'Master',
  7: 'Final',
}

/**
 * 어휘 시리즈 6단 (V2~V7).
 *
 * 재고 실측 2026-09-06 — 세 유형(문맥 어휘·본문 어휘·빈칸 낱말)의 합:
 *   V2 1,158 · V3 1,163 · V4 6,935 · V5 67,369 · V6 45,333 · V7 165,651
 * **전 단이 한 권(60문항)을 넘는다.** V1(초등 저학년)은 빼는데, 그 밴드의 어휘 재고가
 * 518문항뿐이고 그중 대부분이 낱말 단위라 `SERIES_SPINE` 1단(소리·낱말)이 이미 덮는다.
 */
const VOCAB_RUNGS: readonly SeriesRung[] = [2, 3, 4, 5, 6, 7].map((step) =>
  rungFrom(
    step,
    VOCAB_BRAND,
    SUFFIX[step]!,
    ['vocab_choice', 'unit_vocab', 'blank_word'],
    '문맥에서 고르기(객관식) + 본문 어휘(내신형) + 빈칸에 쓰기(단답). ' +
      '고르기만 있으면 재인에 머무르므로 **쓰는 유형을 반드시 섞는다**(원칙 1 Active Recall).',
  ),
)

/**
 * 구문 시리즈 6단 (V2~V7).
 *
 * 재고 실측 2026-09-06 — 네 유형(어법 고르기·고쳐쓰기·단원 문법·영작 배열)의 합:
 *   V2 1,120 · V3 1,152 · V4 4,332 · V5 33,044 · V6 25,887 · V7 88,178
 */
const SYNTAX_RUNGS: readonly SeriesRung[] = [2, 3, 4, 5, 6, 7].map((step) =>
  rungFrom(
    step,
    SYNTAX_BRAND,
    SUFFIX[step]!,
    ['grammar_choice', 'grammar_fix', 'unit_grammar', 'word_order'],
    '고르기 → 고쳐쓰기 → 배열로 **인출 강도를 올린다**. 배열(word_order)이 가장 세고, ' +
      '그것만으로는 학습자가 막히므로 고르기부터 계단을 놓는다(원칙 3 Desirable Difficulty).',
  ),
)

/**
 * ── 단행본은 왜 없나 (실측 2026-09-13) ──────────────────────────────
 *
 * 목표에 「단행본 생성」이 있어 코퍼스를 훑었다
 * (`textbook-corpus/manifest.json` · 문서 94편 · 출판사 6곳):
 *
 *   기출 제외 **75편이 전부 시리즈 소속** — 시리즈가 안 붙은 문서 **0편**
 *   스키마도 출판사 → 시리즈 → 권(`volume`) → 역할(본책·정답해설·워크북…)이라
 *   **단행본이라는 개념 자체가 없다**
 *
 * 그래서 단행본 상품을 **정의하지 않는다.** 근거 없는 단을 만들면 화면이 「낼 수 있다」고
 * 말한 뒤 조판이 빈 권을 낸다 — 이 파일 머리말이 경고한 그대로다.
 *
 * ⚠️ **구조는 막지 않는다.** 단행본은 곧 **1단짜리 시리즈**이고 `rungs` 길이에 제약이 없다.
 *   근거가 생기는 날 `SeriesDef` 하나를 더하면 그대로 돈다 — 코드를 고칠 필요가 없다.
 *   그 사실을 `volume-target.test.ts` 의 「단행본 — 1단 시리즈」가 잠근다.
 *
 * ⚠️ 이 표본은 6곳·79종이고 NE능률에 치우쳐 있다. **「시장에 단행본이 없다」가 아니라
 *   「이 표본에 0편이다」**가 실측이 말하는 전부다. 넓혀 재면 달라질 수 있다.
 */
/* ───────────────────────── 상품 라인 ───────────────────────── */

export const SERIES_CATALOG: readonly SeriesDef[] = [
  {
    id: 'reading',
    kind: 'reading',
    brandId: 'vocaflow',
    brand: SERIES_BRAND,
    question: '글 전체의 논지를 잡는가',
    marketSeries: 16,
    marketExamples: ['리딩튜터 주니어', '빠른독해 바른독해', '달곰한 Literacy'],
    rungs: SERIES_SPINE,
    accent: '#2E7D5A',
    intent: 'active',
    origin: {
      trigger: 'competition',
      evidence:
        '코퍼스 실측 — 시장 시리즈 22종 중 독해가 16종으로 가장 큰 칸이다 (scripts/textbook-corpus/market-series.mjs · 출판사 6곳)',
      since: '2026-09-06',
    },
    retiredWhy: null,
  },
  {
    id: 'vocab',
    kind: 'vocab',
    brandId: 'vocaflow',
    brand: VOCAB_BRAND,
    question: '문맥에서 낱말을 고르고 쓰는가',
    marketSeries: 3,
    marketExamples: ['능률VOCA', 'TED 어휘'],
    rungs: VOCAB_RUNGS,
    accent: '#8B5CF6',
    intent: 'active',
    origin: {
      trigger: 'supply',
      evidence:
        '어휘 재고 28.8만 문항이 담길 책이 없었다 — 단별 실측 V2 1,158 · V3 1,163 · V4 6,935 · V5 67,369 · V6 45,333 · V7 165,651',
      since: '2026-09-06',
    },
    retiredWhy: null,
  },
  {
    id: 'syntax',
    kind: 'syntax',
    brandId: 'vocaflow',
    brand: SYNTAX_BRAND,
    question: '문장 구조와 어법을 다루는가',
    marketSeries: 2,
    marketExamples: ['천일문', '빠른독해 바른독해 - 구문독해'],
    rungs: SYNTAX_RUNGS,
    accent: '#B5803A',
    intent: 'active',
    origin: {
      trigger: 'supply',
      evidence:
        '구문 재고 15.4만 문항이 담길 책이 없었다 — 단별 실측 V2 1,120 · V3 1,152 · V4 4,332 · V5 33,044 · V6 25,887 · V7 88,178',
      since: '2026-09-06',
    },
    retiredWhy: null,
  },
  // ── 브랜드 포트폴리오 28 시리즈(2026-12-05) — 구간별 파일이 정의하고 여기서 모은다 ──
  ...PRESCHOOL_SERIES,
  ...ELEMENTARY_SERIES,
  ...MIDDLE_SERIES,
  ...HIGH_SERIES,
  ...CSAT_SERIES,
  {
    id: 'everyen-play', brand: 'everyEn Play', brandId: 'vocaflow', short: 'PLAY', kind: 'vocab',
    question: '그림과 낱말을 손으로 연결하는가', marketSeries: null, marketExamples: [],
    rungs: [audienceRung(1, 0, 'everyEn Play', [], '발행한 Play V0 유닛의 따라 쓰기·그림 잇기 두 장. 문항 은행 재고와 숙달 점수를 만들지 않는다.')],
    accent: colorsLight.p, intent: 'active', origin: { trigger: 'segment', evidence: 'docs/vocaflow-2.0/PLAY_EXPANSION_DESIGN.md 워크시트 · 유닛당 2장', since: '2026-12-08' }, retiredWhy: null,
  },
] as const

/**
 * **내신 시리즈를 만들지 않은 이유.**
 *
 * 재고는 있다(14.3만). 그런데 시중 내신 교재는 **학교가 쓰는 교과서 본문**에 맞춰 나오고,
 * 그 본문은 출판사 저작물이라 우리가 못 싣는다(`school-types.ts` 의 `own_textbook`).
 * 우리 경로는 학습자가 자기 본문을 넣는 BYO 뿐이라 **미리 찍어 두는 상품이 아니다** —
 * 시리즈로 세우면 매대에 못 올릴 책을 「낼 수 있다」고 세게 된다.
 *
 * 평가 요소표의 `school_exam_fit` 이 이것을 **열위**로 적고 있고, 두 곳이 같은 말을 한다.
 */
export const SCHOOL_SERIES_BLOCKED =
  '학교 교과서 본문이 있어야 하는데 그것은 출판사 저작물이다 — 우리 경로는 학습자가 본문을 넣는 BYO 뿐이라 미리 찍어 두는 상품이 아니다'

/**
 * 시장 시리즈 총수 — **코퍼스 실측**(기출 제외 · 출판사 6곳). 조사 분모(`MARKET_SURVEY_TOTAL`,
 * `market-survey.ts`)와 다른 수다 — 31 시리즈의 분모는 조사 쪽이 맡는다.
 */
export const MARKET_SERIES_TOTAL = 22

/**
 * 정의된 시리즈 수 / 시장 시리즈 수.
 *
 * ⚠️ **「지금 몇 개가 팔리나」는 여기서 못 센다.** 그것은 `textbook_volume_renders` 만
 *   아는 사실이고, 상수에서 세던 옛 `seriesShipping()` 이 정확히 그 이유로 틀렸다
 *   (`series-lifecycle.ts` 머리말). 출고 수가 필요하면 조판 기록을 읽어 `judgeLifecycle()`
 *   에 넘긴다 — 이 함수는 **분모만** 소유한다.
 */
export function seriesDefined(catalog: readonly SeriesDef[] = SERIES_CATALOG): {
  defined: number
  /** 분모 — 조사 분모 총수(`MARKET_SURVEY_TOTAL`, README 2026-12-05). */
  market: number
  /** 분모의 출처. 코퍼스 실측 22 는 `corpus` 칸에 따로 싣는다 — 둘을 섞지 않는다. */
  source: 'survey'
  corpus: number
} {
  return {
    defined: catalog.length,
    market: MARKET_SURVEY_TOTAL,
    source: 'survey',
    corpus: MARKET_SERIES_TOTAL,
  }
}

/** 한 시리즈가 한 권에 필요한 문항 수를 채웠는지 판정할 때 쓰는 분모. */
export { ITEMS_PER_VOLUME as SERIES_ITEMS_PER_VOLUME }
