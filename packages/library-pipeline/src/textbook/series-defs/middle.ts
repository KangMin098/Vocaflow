// packages/library-pipeline/src/textbook/series-defs/middle.ts
//
// **중등 구간 시리즈** — 브랜드 포트폴리오(2026-12-05 · docs/proposals/brand-portfolio-20261205).
// `SERIES_CATALOG` 가 이 배열을 모은다. 이 파일은 구간 담당만 고친다.
//
// 중등 기본 범위는 V4~V5, 선행으로 V6~V7 까지 잇는다(README 1절 — 구간에 상한을 두지 않는다).
// 재고는 2026-12-05 `textbook_shelf_inventory()` 재측정 — 단마다 그 단 유형의 합(해설 있는 수).
// 여섯 시리즈 모두 portfolio.json 의 수와 같았고, 재고 0 인 유형 · 60 미만 단은 없었다.

import { marketSurvey } from '../market-survey'
import type { SeriesDef } from '../series-catalog'
import { NEW_SERIES_ACCENT } from './accents'
import { audienceRung } from './rung'

const SINCE = '2026-12-05'
const EVIDENCE = 'docs/proposals/brand-portfolio-20261205/README.md 1절 + 단별 재고'

const COMPASS_MARKET = ['리딩튜터 Junior(NE능률)', '1316 Reading(NE능률)', '미리 수능 영어(쎄듀)', '첫단추(쎄듀)']
const KEYSTONE_MARKET = [
  'Grammar Inside(NE능률, 2026 개정)',
  'Grammar Zone 중등(NE능률)',
  '천일문 중등 GRAMMAR / WRITING(쎄듀)',
  '마더텅 중학영문법 3800제',
]
const ANCHOR_MARKET = ['능률VOCA 중등(NE능률, 2025 개정)', '어휘끝 중학(쎄듀, 2025 개정)', '워드마스터 중등(이투스북)']

/*
 * Compass Reading — 재측정 V4 634 · V5 3,694 · V6 6,726 (해설 같음)
 */
const COMPASS_READING = 'Compass Reading'
/*
 * Compass Prep — 재측정 V5 14,068 · V6 163,248(해설 163,202) · V7 46,991(해설 46,975)
 */
const COMPASS_PREP = 'Compass Prep'
/*
 * Keystone Grammar — 재측정 V4 3,947 · V5 35,340(해설 34,656) · V6 62,872
 */
const KEYSTONE_GRAMMAR = 'Keystone Grammar'
/*
 * Keystone Writing — 재측정 V4 8,282 · V5 78,053 · V6 131,434 (해설 같음)
 */
const KEYSTONE_WRITING = 'Keystone Writing'
/*
 * Anchor Voca — 재측정 V4 3,423 · V5 36,750(해설 33,632) · V6 55,750 · V7 75,772
 */
const ANCHOR_VOCA = 'Anchor Voca'
/*
 * Anchor Voca Recall — 재측정 V4 4,358 · V5 44,242 · V6 72,437 (해설 같음)
 */
const ANCHOR_RECALL = 'Anchor Voca Recall'

const READING_TYPES_V4 = ['title', 'topic', 'blank', 'main_point', 'mood', 'long_reference', 'irrelevant'] as const
const READING_TYPES_FULL = [
  'title',
  'topic',
  'blank',
  'content_match',
  'main_point',
  'claim',
  'purpose',
  'mood',
  'summary',
  'implication',
  'long_reference',
  'irrelevant',
] as const
const PREP_TYPES = ['order', 'insert', 'irrelevant', 'blank', 'summary', 'implication'] as const
const PREP_TYPES_V7 = ['order', 'insert', 'irrelevant', 'blank', 'summary'] as const
const GRAMMAR_TYPES = ['grammar_choice', 'unit_grammar', 'grammar_fix'] as const
const WRITING_TYPES = ['word_order', 'blank_word', 'grammar_fix'] as const
const VOCA_TYPES = ['vocab_choice', 'unit_vocab'] as const
const RECALL_TYPES = ['blank_word'] as const

export const MIDDLE_SERIES: readonly SeriesDef[] = [
  {
    id: 'compass-reading',
    brand: COMPASS_READING,
    brandId: 'compass',
    short: 'READING',
    kind: 'reading',
    question: '지문의 중심 내용과 논지를 잡는가',
    marketSeries: marketSurvey('reading', '중등'),
    marketExamples: COMPASS_MARKET,
    rungs: [
      audienceRung(1, 4, COMPASS_READING, [...READING_TYPES_V4],
        'V4 — 초6~중1 기본(선행 초3~4) 중등 첫 독해: 제목·주제·요지로 글의 방향을 잡는다(634문항)'),
      audienceRung(2, 5, COMPASS_READING, [...READING_TYPES_FULL],
        'V5 — 중2~3 기본(선행 초5~6) 중등 본선: 내용 일치·주장·목적·요약까지 논지를 따라간다(3,694문항)'),
      audienceRung(3, 6, COMPASS_READING, [...READING_TYPES_FULL],
        'V6 — 중등 선행 칸(고1 기본 · 선행 초6~중1): 같은 시리즈로 고1 수준 지문까지 브랜드를 갈아타지 않고 잇는다(6,726문항)'),
    ],
    accent: NEW_SERIES_ACCENT['compass-reading'],
    intent: 'active',
    origin: {
      trigger: 'competition',
      evidence: `${EVIDENCE} V4: 634 · V5: 3,694 · V6: 6,726`,
      since: SINCE,
    },
    retiredWhy: null,
  },
  {
    id: 'compass-prep',
    brand: COMPASS_PREP,
    brandId: 'compass',
    short: 'PREP',
    kind: 'exam',
    question: '학평·수능 유형을 미리 푸는가',
    marketSeries: marketSurvey('exam', '중등'),
    marketExamples: COMPASS_MARKET,
    rungs: [
      audienceRung(1, 5, COMPASS_PREP, [...PREP_TYPES],
        'V5 — 중2~3 기본(선행 초5~6): 순서·삽입·무관한 문장·빈칸 같은 수능 유형을 중등 지문으로 처음 미리 푼다(14,068문항)'),
      audienceRung(2, 6, COMPASS_PREP, [...PREP_TYPES],
        'V6 — 고1 기본(선행 초6~중1): 학평 수준 지문으로 같은 유형을 이어 선행한다(163,248문항)'),
      audienceRung(3, 7, COMPASS_PREP, [...PREP_TYPES_V7],
        'V7 — 고2~3 기본(선행 중2~3): 수능 수준 선행 칸 — 함축 유형은 이 단 계단에서 빼고 다섯 유형으로 잇는다(46,991문항)'),
    ],
    accent: NEW_SERIES_ACCENT['compass-prep'],
    intent: 'active',
    origin: {
      trigger: 'competition',
      evidence: `${EVIDENCE} V5: 14,068 · V6: 163,248 · V7: 46,991`,
      since: SINCE,
    },
    retiredWhy: null,
  },
  {
    id: 'keystone-grammar',
    brand: KEYSTONE_GRAMMAR,
    brandId: 'keystone',
    short: 'GRAMMAR',
    kind: 'grammar',
    question: '문법을 고르고 고쳐 쓰는가',
    marketSeries: marketSurvey('grammar', '중등'),
    marketExamples: KEYSTONE_MARKET,
    rungs: [
      audienceRung(1, 4, KEYSTONE_GRAMMAR, [...GRAMMAR_TYPES],
        'V4 — 초6~중1 기본(선행 초3~4) 중등 내신 문법의 첫 권: 어법 고르기·단원 문법·고쳐 쓰기(3,947문항)'),
      audienceRung(2, 5, KEYSTONE_GRAMMAR, [...GRAMMAR_TYPES],
        'V5 — 중2~3 기본(선행 초5~6) 내신 본선 문법: 같은 세 유형을 한 단 위 문장으로(35,340문항)'),
      audienceRung(3, 6, KEYSTONE_GRAMMAR, [...GRAMMAR_TYPES],
        'V6 — 중등 선행 칸(고1 기본 · 선행 초6~중1): 고1 어법 수준까지 시리즈를 위로 잇는다(62,872문항)'),
    ],
    accent: NEW_SERIES_ACCENT['keystone-grammar'],
    intent: 'active',
    origin: {
      trigger: 'competition',
      evidence: `${EVIDENCE} V4: 3,947 · V5: 35,340 · V6: 62,872`,
      since: SINCE,
    },
    retiredWhy: null,
  },
  {
    id: 'keystone-writing',
    brand: KEYSTONE_WRITING,
    brandId: 'keystone',
    short: 'WRITING',
    kind: 'writing',
    question: '서술형 — 배열하고 채워 문장을 완성하는가',
    marketSeries: marketSurvey('writing', '중등'),
    marketExamples: KEYSTONE_MARKET,
    rungs: [
      audienceRung(1, 4, KEYSTONE_WRITING, [...WRITING_TYPES],
        'V4 — 초6~중1 기본(선행 초3~4) 중등 서술형 첫 권: 낱말 배열·빈칸 쓰기·고쳐 쓰기로 문장을 완성한다(8,282문항)'),
      audienceRung(2, 5, KEYSTONE_WRITING, [...WRITING_TYPES],
        'V5 — 중2~3 기본(선행 초5~6) 내신 서술형 본선: 더 긴 문장을 배열하고 채운다(78,053문항)'),
      audienceRung(3, 6, KEYSTONE_WRITING, [...WRITING_TYPES],
        'V6 — 중등 선행 칸(고1 기본 · 선행 초6~중1): 고1 수준 문장으로 서술형을 잇는다(131,434문항)'),
    ],
    accent: NEW_SERIES_ACCENT['keystone-writing'],
    intent: 'active',
    origin: {
      trigger: 'competition',
      evidence: `${EVIDENCE} V4: 8,282 · V5: 78,053 · V6: 131,434`,
      since: SINCE,
    },
    retiredWhy: null,
  },
  {
    id: 'anchor-voca',
    brand: ANCHOR_VOCA,
    brandId: 'anchor',
    short: 'VOCA',
    kind: 'vocab',
    question: '문맥에서 낱말을 고르는가',
    marketSeries: marketSurvey('vocab', '중등'),
    marketExamples: ANCHOR_MARKET,
    rungs: [
      audienceRung(1, 4, ANCHOR_VOCA, [...VOCA_TYPES],
        'V4 — 초6~중1 기본(선행 초3~4) 중등 어휘 첫 권: 지문 낱말 87~90% 선을 문맥 고르기로 붙든다(3,423문항)'),
      audienceRung(2, 5, ANCHOR_VOCA, [...VOCA_TYPES],
        'V5 — 중2~3 기본(선행 초5~6) 중등 어휘 본선: 92~94% 선의 낱말을 문맥에서 고른다(36,750문항)'),
      audienceRung(3, 6, ANCHOR_VOCA, [...VOCA_TYPES],
        'V6 — 중등 선행 칸(고1 기본 · 선행 초6~중1): 95~97% 읽히는 칸의 낱말 — Acorn·Prime 과 같은 풀이라 소재는 달라야 한다(55,750문항)'),
      audienceRung(4, 7, ANCHOR_VOCA, [...VOCA_TYPES],
        'V7 — 중등 선행 끝 칸(고2~3 기본 · 선행 중2~3): 98%+ 편한 칸까지 시리즈를 잇는다(75,772문항)'),
    ],
    accent: NEW_SERIES_ACCENT['anchor-voca'],
    intent: 'active',
    origin: {
      trigger: 'competition',
      evidence: `${EVIDENCE} V4: 3,423 · V5: 36,750 · V6: 55,750 · V7: 75,772`,
      since: SINCE,
    },
    retiredWhy: null,
  },
  {
    id: 'anchor-voca-recall',
    brand: ANCHOR_RECALL,
    brandId: 'anchor',
    short: 'RECALL',
    kind: 'vocab',
    question: '낱말을 보지 않고 써내는가',
    marketSeries: marketSurvey('vocab', '중등'),
    marketExamples: ANCHOR_MARKET,
    rungs: [
      audienceRung(1, 4, ANCHOR_RECALL, [...RECALL_TYPES],
        'V4 — 초6~중1 기본(선행 초3~4): 고르기를 넘어 빈칸에 낱말을 직접 써내는 인출 연습 첫 권(4,358문항)'),
      audienceRung(2, 5, ANCHOR_RECALL, [...RECALL_TYPES],
        'V5 — 중2~3 기본(선행 초5~6) 중등 본선: 보기 없이 문맥으로 낱말을 써낸다(44,242문항)'),
      audienceRung(3, 6, ANCHOR_RECALL, [...RECALL_TYPES],
        'V6 — 중등 선행 칸(고1 기본 · 선행 초6~중1): 고1 수준 낱말을 보지 않고 써낸다(72,437문항)'),
    ],
    accent: NEW_SERIES_ACCENT['anchor-voca-recall'],
    intent: 'active',
    origin: {
      trigger: 'competition',
      evidence: `${EVIDENCE} V4: 4,358 · V5: 44,242 · V6: 72,437`,
      since: SINCE,
    },
    retiredWhy: null,
  },
]
