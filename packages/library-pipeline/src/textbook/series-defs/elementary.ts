// packages/library-pipeline/src/textbook/series-defs/elementary.ts
//
// **초등 구간 시리즈** — 브랜드 포트폴리오(2026-12-05 · docs/proposals/brand-portfolio-20261205).
// `SERIES_CATALOG` 가 이 배열을 모은다. 이 파일은 구간 담당만 고친다.
//
// ── 재고 재측정 (2026-12-05 · `select * from textbook_shelf_inventory()`) ──
// 단마다 그 권 유형의 저장 문항 합. portfolio.json 의 inventory 와 모두 같았다. 재고 0 인 유형 없음.
//   Pebble Reading     V2 310 · V3 383 · V4 634 · V5 3,694 · V6 6,726
//   Pebble Bridge      V4 4,934
//   Kite Grammar       V1 139 · V2 876 · V3 940 · V4 3,947 · V5 35,340(해설 34,656) · V6 62,872
//   Kite Writing       V2 1,215 · V3 1,413 · V4 8,282
//   Acorn Voca         V2 647 · V3 657 · V4 3,423 · V5 36,750(해설 33,632) · V6 55,750
//   Acorn Voca Recall  V2 513 · V3 552 · V4 4,358
// 생성형 유형은 이 구간에 없다(모두 저장 문항).

import { NEW_SERIES_ACCENT } from './accents'
import { audienceRung } from './rung'
import { marketSurvey } from '../market-survey'
import type { SeriesDef } from '../series-catalog'

const EVIDENCE = 'docs/proposals/brand-portfolio-20261205/README.md 1절 + 단별 재고'
const SINCE = '2026-12-05'

const PEBBLE_MARKET = ['Bricks Reading(브릭스)', '리딩튜터 Starter(NE능률)', '달곰한 Literacy Reading(NE능률)']
const KITE_MARKET = ['초등 Grammar Inside 1~6(NE능률)', 'Bricks ELT Grammar(브릭스)']
const ACORN_MARKET = ['능률VOCA 초등 필수(NE능률)', 'Bricks Vocabulary(브릭스)', '워드마스터 초등(이투스북)']

const READING_FULL = [
  'title', 'topic', 'blank', 'content_match', 'main_point', 'claim', 'purpose',
  'mood', 'summary', 'implication', 'long_reference', 'irrelevant',
] as const

export const ELEMENTARY_SERIES: readonly SeriesDef[] = [
  {
    id: 'pebble-reading',
    brand: 'Pebble Reading',
    brandId: 'pebble',
    short: 'READING',
    kind: 'reading',
    question: '글의 제목·주제·빈칸을 잡는가',
    marketSeries: marketSurvey('reading', '초등'),
    marketExamples: PEBBLE_MARKET,
    rungs: [
      audienceRung(1, 2, 'Pebble Reading', ['title', 'topic', 'blank', 'irrelevant'],
        'V2(초2~3 · 선행 7세) — 짧은 글에서 제목·주제·빈칸 넷만 잡는 첫 독해 권'),
      audienceRung(2, 3, 'Pebble Reading',
        ['title', 'topic', 'blank', 'content_match', 'main_point', 'claim', 'purpose', 'summary', 'implication', 'irrelevant'],
        'V3(초4~5 · 선행 초1~2) — 지문 낱말 81~85% 칸, 요지·주장·목적·요약으로 물음을 넓힌다'),
      audienceRung(3, 4, 'Pebble Reading',
        ['title', 'topic', 'blank', 'main_point', 'mood', 'long_reference', 'irrelevant'],
        'V4(초6~중1 · 선행 초3~4) — 87~90% 칸, 분위기와 긴 글 지칭을 더해 본선 끝을 맺는다'),
      audienceRung(4, 5, 'Pebble Reading', [...READING_FULL],
        'V5(중2~3 · 선행 초5~6) — 초등 선행 학습자가 브랜드를 갈아타지 않고 잇는 12유형 권'),
      audienceRung(5, 6, 'Pebble Reading', [...READING_FULL],
        'V6(고1 · 선행 초6~중1) — 95~97% 읽히는 칸, 초등 리딩의 맨 윗단으로 중등 독해에 넘긴다'),
    ],
    accent: NEW_SERIES_ACCENT['pebble-reading'],
    intent: 'active',
    origin: {
      trigger: 'competition',
      evidence: `${EVIDENCE} V2: 310 · V3: 383 · V4: 634 · V5: 3694 · V6: 6726`,
      since: SINCE,
    },
    retiredWhy: null,
  },
  {
    id: 'pebble-bridge',
    brand: 'Pebble Bridge',
    brandId: 'pebble',
    short: 'BRIDGE',
    kind: 'integrated',
    question: '중학 영어로 건너갈 독해·어휘·문법이 한 권에 섰는가',
    marketSeries: marketSurvey('integrated', '초등'),
    marketExamples: PEBBLE_MARKET,
    rungs: [
      audienceRung(1, 4, 'Pebble Bridge',
        ['title', 'topic', 'blank', 'unit_vocab', 'unit_grammar', 'word_order'],
        'V4(초6~중1 · 선행 초3~4) — 중학 입학 직전 독해·어휘·문법·배열을 한 권에 묶은 다리 권'),
    ],
    accent: NEW_SERIES_ACCENT['pebble-bridge'],
    intent: 'active',
    origin: {
      trigger: 'competition',
      evidence: `${EVIDENCE} V4: 4934`,
      since: SINCE,
    },
    retiredWhy: null,
  },
  {
    id: 'kite-grammar',
    brand: 'Kite Grammar',
    brandId: 'kite',
    short: 'GRAMMAR',
    kind: 'grammar',
    question: '문법 규칙을 고르고 고치는가',
    marketSeries: marketSurvey('grammar', '초등'),
    marketExamples: KITE_MARKET,
    rungs: ([
      [1, '7세~초1 · 선행 6세 — 첫 문법 꼴을 고르고 틀린 꼴 하나를 고치는 입문 권'],
      [2, '초2~3 · 선행 7세 — 단원 문법 295 로 규칙 하나씩 고르고 고치는 연습을 넓힌다'],
      [3, '초4~5 · 선행 초1~2 — 문장이 길어져 시제·수 일치 같은 규칙을 문장 안에서 가린다'],
      [4, '초6~중1 · 선행 초3~4 — 초등 본선의 끝, 고치기 2,709 로 오류 찾기를 굳힌다'],
      [5, '중2~3 · 선행 초5~6 — 선행 학습자가 브랜드를 바꾸지 않고 잇는 5권(README 1절)'],
      [6, '고1 · 선행 초6~중1 — 초등 문법의 맨 윗단, 중등 문법 브랜드로 넘기는 자리'],
    ] as const).map(([v, why], i) =>
      audienceRung(i + 1, v, 'Kite Grammar', ['grammar_choice', 'unit_grammar', 'grammar_fix'], `V${v}(${why})`),
    ),
    accent: NEW_SERIES_ACCENT['kite-grammar'],
    intent: 'active',
    origin: {
      trigger: 'competition',
      evidence: `${EVIDENCE} V1: 139 · V2: 876 · V3: 940 · V4: 3947 · V5: 35340 · V6: 62872`,
      since: SINCE,
    },
    retiredWhy: null,
  },
  {
    id: 'kite-writing',
    brand: 'Kite Writing',
    brandId: 'kite',
    short: 'WRITING',
    kind: 'writing',
    question: '배열하고 채워 문장을 쓰는가',
    marketSeries: marketSurvey('writing', '초등'),
    marketExamples: KITE_MARKET,
    rungs: ([
      [2, '초2~3 · 선행 7세 — 낱말을 배열하고 빈칸 낱말을 채워 첫 문장 쓰기를 시작한다'],
      [3, '초4~5 · 선행 초1~2 — 배열 380 으로 문장이 길어지고 틀린 꼴 고치기를 함께 한다'],
      [4, '초6~중1 · 선행 초3~4 — 배열·빈칸·고치기 8,282 로 중학 서술형 직전까지 끌어올린다'],
    ] as const).map(([v, why], i) =>
      audienceRung(i + 1, v, 'Kite Writing', ['word_order', 'blank_word', 'grammar_fix'], `V${v}(${why})`),
    ),
    accent: NEW_SERIES_ACCENT['kite-writing'],
    intent: 'active',
    origin: {
      trigger: 'competition',
      evidence: `${EVIDENCE} V2: 1215 · V3: 1413 · V4: 8282`,
      since: SINCE,
    },
    retiredWhy: null,
  },
  {
    id: 'acorn-voca',
    brand: 'Acorn Voca',
    brandId: 'acorn',
    short: 'VOCA',
    kind: 'vocab',
    question: '문맥에서 낱말을 고르는가',
    marketSeries: marketSurvey('vocab', '초등'),
    marketExamples: ACORN_MARKET,
    rungs: ([
      [2, '초2~3 · 선행 7세 — 짧은 문맥에서 알맞은 낱말을 고르는 초등 어휘 첫 권'],
      [3, '초4~5 · 선행 초1~2 — 지문 낱말 81~85% 칸, 문맥 선택과 단원 어휘를 함께 쌓는다'],
      [4, '초6~중1 · 선행 초3~4 — 단원 어휘 2,628 로 중학 진입 어휘를 채우는 본선 끝 권'],
      [5, '중2~3 · 선행 초5~6 — 선행 학습자가 같은 브랜드로 잇는 5권(README 1절)'],
      [6, '고1 · 선행 초6~중1 — V6 어휘 풀을 다른 브랜드와 나눠 쓰는 맨 윗단(README 3절)'],
    ] as const).map(([v, why], i) =>
      audienceRung(i + 1, v, 'Acorn Voca', ['vocab_choice', 'unit_vocab'], `V${v}(${why})`),
    ),
    accent: NEW_SERIES_ACCENT['acorn-voca'],
    intent: 'active',
    origin: {
      trigger: 'competition',
      evidence: `${EVIDENCE} V2: 647 · V3: 657 · V4: 3423 · V5: 36750 · V6: 55750`,
      since: SINCE,
    },
    retiredWhy: null,
  },
  {
    id: 'acorn-voca-recall',
    brand: 'Acorn Voca Recall',
    brandId: 'acorn',
    short: 'RECALL',
    kind: 'vocab',
    question: '낱말을 보지 않고 써내는가',
    marketSeries: marketSurvey('vocab', '초등'),
    marketExamples: ACORN_MARKET,
    rungs: ([
      [2, '초2~3 · 선행 7세 — 고르기 대신 빈칸에 낱말을 직접 써내는 인출 연습 첫 권'],
      [3, '초4~5 · 선행 초1~2 — 빈칸 낱말 552 로 Acorn Voca 3권과 짝을 이뤄 써내기를 넓힌다'],
      [4, '초6~중1 · 선행 초3~4 — 빈칸 낱말 4,358 로 중학 직전 어휘를 보지 않고 써낸다'],
    ] as const).map(([v, why], i) =>
      audienceRung(i + 1, v, 'Acorn Voca Recall', ['blank_word'], `V${v}(${why})`),
    ),
    accent: NEW_SERIES_ACCENT['acorn-voca-recall'],
    intent: 'active',
    origin: {
      trigger: 'competition',
      evidence: `${EVIDENCE} V2: 513 · V3: 552 · V4: 4358`,
      since: SINCE,
    },
    retiredWhy: null,
  },
]
