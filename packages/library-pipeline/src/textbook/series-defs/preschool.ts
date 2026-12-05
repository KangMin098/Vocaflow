// packages/library-pipeline/src/textbook/series-defs/preschool.ts
//
// **미취학 구간 시리즈** — 브랜드 포트폴리오(2026-12-05 · docs/proposals/brand-portfolio-20261205).
// `SERIES_CATALOG` 가 이 배열을 모은다. 이 파일은 구간 담당만 고친다.
//
// ── 재고 재측정 (2026-12-05 · `select * from textbook_shelf_inventory()`) ──
// 단마다 그 권 유형의 저장 문항 합. portfolio.json 의 inventory 와 모두 같았다.
//   Dot Phonics   V1  저장 0 — 생성형 3종만(아래)
//   Dot Spelling  V1  blank_word 74 (+ spell_blank 생성) · V2 blank_word 513 (+ spell_blank 생성)
//   Sprout Words  V1  vocab_choice 43 + unit_vocab 69 = 112 (+ word_meaning 생성)
//                 V2  vocab_choice 195 + unit_vocab 452 = 647 (+ word_meaning 생성)
//   Nest Sentence V1  word_order 67 + grammar_choice 34 = 101 · V2 word_order 253 + grammar_choice 132 = 385
//
// ── 생성형 3종(rhyme · word_meaning · spell_blank) — DB 에 없다 ──────────
// `textbook/elementary.ts` 가 교육과정 초등 기본어휘(`kcurr2022_1`)에서 그 자리에서 만든다.
// 같은 날 사전으로 잰 생성 가능 수(SQL 로 빌더 조건을 옮겨 잰 근사 · V1·V2 가 같은 풀을 쓴다):
//   word_meaning  최대 808  (kcurr2022_1 808낱말 · meaning_ko 808)
//   rhyme         최대 504  (각운 무리 2개 이상인 143무리에 든 낱말)
//   spell_blank   약 528    (3~8자 · 빈칸 꼴에 맞는 사전 낱말이 하나뿐인 자리가 있는 낱말)
// → Dot Phonics 1권(생성형만)도 한 권 몫 60 을 넉넉히 넘는다.

import { NEW_SERIES_ACCENT } from './accents'
import { audienceRung } from './rung'
import { marketSurvey } from '../market-survey'
import type { SeriesDef } from '../series-catalog'

const EVIDENCE = 'docs/proposals/brand-portfolio-20261205/README.md 1절 + 단별 재고'
const SINCE = '2026-12-05'

export const PRESCHOOL_SERIES: readonly SeriesDef[] = [
  {
    id: 'dot-phonics',
    brand: 'Dot Phonics',
    brandId: 'dot',
    short: 'PHONICS',
    kind: 'phonics',
    question: '소리와 철자를 잇는가',
    marketSeries: marketSurvey('phonics', '미취학'),
    marketExamples: ['기적의 파닉스(길벗스쿨)', 'Smart Phonics(이퓨쳐)', 'Phonics Monster(에이리스트)'],
    rungs: [
      audienceRung(1, 1, 'Dot Phonics', ['rhyme', 'spell_blank', 'word_meaning'],
        'V1 은 지문이 없는 칸 — 운율·철자·뜻을 교육과정 기본어휘에서 생성해 소리와 철자를 잇는다'),
    ],
    accent: NEW_SERIES_ACCENT['dot-phonics'],
    intent: 'active',
    origin: {
      trigger: 'competition',
      evidence: `${EVIDENCE} V1: 저장 0 · 생성 word_meaning 808 · rhyme 504 · spell_blank 약 528`,
      since: SINCE,
    },
    retiredWhy: null,
  },
  {
    id: 'dot-spelling',
    brand: 'Dot Spelling',
    brandId: 'dot',
    short: 'SPELLING',
    kind: 'phonics',
    question: '들은 낱말을 철자로 써내는가',
    marketSeries: marketSurvey('phonics', '미취학'),
    marketExamples: ['기적의 파닉스(길벗스쿨)', 'Smart Phonics(이퓨쳐)', 'Phonics Monster(에이리스트)'],
    rungs: [
      audienceRung(1, 1, 'Dot Spelling', ['spell_blank', 'blank_word'],
        'V1(7세~초1 · 선행 6세) — 첫 낱말의 철자를 글자 하나·낱말 하나 빈칸으로 써내게 한다'),
      audienceRung(2, 2, 'Dot Spelling', ['spell_blank', 'blank_word'],
        'V2(초2~3 · 선행 7세) — 낱말이 길어지고 빈칸 낱말 재고가 513 으로 늘어 철자 인출을 넓힌다'),
    ],
    accent: NEW_SERIES_ACCENT['dot-spelling'],
    intent: 'active',
    origin: {
      trigger: 'competition',
      evidence: `${EVIDENCE} V1: blank_word 74 + spell_blank 생성 약 528 · V2: blank_word 513 + spell_blank 생성`,
      since: SINCE,
    },
    retiredWhy: null,
  },
  {
    id: 'sprout-words',
    brand: 'Sprout Words',
    brandId: 'sprout',
    short: 'WORDS',
    kind: 'vocab',
    question: '첫 낱말을 뜻과 문맥으로 아는가',
    marketSeries: marketSurvey('vocab', '미취학'),
    marketExamples: ['능률VOCA 초등 기본(NE능률)', 'Bricks Vocabulary(브릭스)'],
    rungs: [
      audienceRung(1, 1, 'Sprout Words', ['word_meaning', 'vocab_choice', 'unit_vocab'],
        'V1(7세~초1 · 선행 6세) — 기본어휘 뜻을 먼저 잇고 짧은 문맥에서 같은 낱말을 고르게 한다'),
      audienceRung(2, 2, 'Sprout Words', ['word_meaning', 'vocab_choice', 'unit_vocab'],
        'V2(초2~3 · 선행 7세) — 문맥 어휘 재고 647 로 뜻 알기에서 문맥 속 쓰임으로 무게를 옮긴다'),
    ],
    accent: NEW_SERIES_ACCENT['sprout-words'],
    intent: 'active',
    origin: {
      trigger: 'competition',
      evidence: `${EVIDENCE} V1: 112 (+ word_meaning 생성 808) · V2: 647 (+ word_meaning 생성)`,
      since: SINCE,
    },
    retiredWhy: null,
  },
  {
    id: 'nest-sentence',
    brand: 'Nest Sentence',
    brandId: 'nest',
    short: 'SENTENCE',
    kind: 'writing',
    question: '낱말을 배열해 첫 문장을 만드는가',
    marketSeries: marketSurvey('writing', '미취학'),
    marketExamples: ['초등 천일문(쎄듀)', '초등영어 된다 시리즈(NE능률)'],
    rungs: [
      audienceRung(1, 1, 'Nest Sentence', ['word_order', 'grammar_choice'],
        'V1(7세~초1 · 선행 6세) — 낱말 몇 개를 이어 첫 문장을 세우고 꼴 하나를 고르게 한다'),
      audienceRung(2, 2, 'Nest Sentence', ['word_order', 'grammar_choice'],
        'V2(초2~3 · 선행 7세) — 배열 253 · 어법 132 로 문장이 길어지고 꼴 선택이 늘어난다'),
    ],
    accent: NEW_SERIES_ACCENT['nest-sentence'],
    intent: 'active',
    origin: {
      trigger: 'competition',
      evidence: `${EVIDENCE} V1: 101 · V2: 385`,
      since: SINCE,
    },
    retiredWhy: null,
  },
]
