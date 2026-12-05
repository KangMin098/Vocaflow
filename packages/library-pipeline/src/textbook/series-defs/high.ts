// packages/library-pipeline/src/textbook/series-defs/high.ts
//
// **고등 구간 시리즈** — 브랜드 포트폴리오(2026-12-05 · docs/proposals/brand-portfolio-20261205).
// `SERIES_CATALOG` 가 이 배열을 모은다. 이 파일은 구간 담당만 고친다.
//
// 재측정 2026-12-05 `textbook_shelf_inventory()` — 단마다 그 권 유형의 문항 합(portfolio.json 과 같다):
//   Summit Reading    V6 1,362 · V7 337
//   Summit Logic      V6 162,616 · V7 46,905 · V8 542
//   Axis Syntax       V6 58,997 · V7 74,592 · V8 136
//   Axis Grammar      V6 18,019 · V7 15,442 · V8 79
//   Prime Voca        V6 55,750 · V7 75,772 · V8 181
//   Prime Voca Recall V6 72,437 · V7 92,287 · V8 117
// 모든 단이 한 권 몫(60) 이상이고, 선언한 유형 중 재고 0 인 것은 없다.

import type { SeriesDef } from '../series-catalog'
import { marketSurvey } from '../market-survey'
import { NEW_SERIES_ACCENT } from './accents'
import { audienceRung } from './rung'

const EVIDENCE = 'docs/proposals/brand-portfolio-20261205/README.md 1절 + 단별 재고'
const SINCE = '2026-12-05'

const SUMMIT_MARKET = ['리딩튜터(NE능률)', '빠른독해 바른독해(NE능률)', '올림포스(EBS)', '첫단추 독해유형/독해실전(쎄듀)']
const AXIS_MARKET = ['천일문 입문/기본(쎄듀)', '천일문 고등 GRAMMAR(쎄듀)', 'Grammar Zone(NE능률)', 'RANK 77(쎄듀)']
const PRIME_MARKET = ['어휘끝 고교기본(쎄듀, 2026 개정)', '능률VOCA 고교필수(NE능률)', '워드마스터 고등 Basic(이투스북)']

export const HIGH_SERIES: readonly SeriesDef[] = [
  {
    id: 'summit-reading',
    brand: 'Summit Reading',
    brandId: 'summit',
    short: 'READING',
    kind: 'reading',
    question: '학평 유형별로 논지를 잡는가',
    marketSeries: marketSurvey('reading', '고등'),
    marketExamples: SUMMIT_MARKET,
    rungs: [
      audienceRung(
        1,
        6,
        'Summit Reading',
        ['title', 'topic', 'blank', 'content_match', 'main_point', 'claim', 'purpose', 'mood', 'summary', 'implication', 'long_reference'],
        'V6 = 고1 기본 경로(선행 초6~중1) — 지문 낱말 95~97% 가 읽히는 칸에서 학평 대의·세부 유형을 연다',
      ),
      audienceRung(
        2,
        7,
        'Summit Reading',
        ['title', 'topic', 'blank', 'content_match', 'main_point', 'claim', 'purpose', 'summary'],
        'V7 = 고2~3 기본 경로(선행 중2~3) — 98%+ 편한 칸에서 같은 대의 유형을 수능 길이 지문으로 올린다',
      ),
    ],
    accent: NEW_SERIES_ACCENT['summit-reading'],
    intent: 'active',
    origin: { trigger: 'competition', evidence: `${EVIDENCE} V6: 1362 · V7: 337`, since: SINCE },
    retiredWhy: null,
  },
  {
    id: 'summit-logic',
    brand: 'Summit Logic',
    brandId: 'summit',
    short: 'LOGIC',
    kind: 'reading',
    question: '순서·삽입·무관 문장을 푸는가',
    marketSeries: marketSurvey('reading', '고등'),
    marketExamples: SUMMIT_MARKET,
    rungs: [
      audienceRung(1, 6, 'Summit Logic', ['order', 'insert', 'irrelevant'], 'V6 = 고1 기본 경로(선행 초6~중1) — 읽히는 칸의 지문으로 글의 흐름(순서·삽입·무관)을 처음 잡는다'),
      audienceRung(2, 7, 'Summit Logic', ['order', 'insert', 'irrelevant'], 'V7 = 고2~3 기본 경로(선행 중2~3) — 수능 수준 지문에서 연결어·지시어 단서로 흐름을 푼다'),
      audienceRung(3, 8, 'Summit Logic', ['order', 'insert', 'irrelevant'], 'V8 = 고3 상위(선행 고1) — 98.6~99.3% 요구선의 어려운 지문으로 흐름 유형을 마무리한다'),
    ],
    accent: NEW_SERIES_ACCENT['summit-logic'],
    intent: 'active',
    origin: { trigger: 'competition', evidence: `${EVIDENCE} V6: 162616 · V7: 46905 · V8: 542`, since: SINCE },
    retiredWhy: null,
  },
  {
    id: 'axis-syntax',
    brand: 'Axis Syntax',
    brandId: 'axis',
    short: 'SYNTAX',
    kind: 'syntax',
    question: '긴 문장을 구조로 읽고 다시 쓰는가',
    marketSeries: marketSurvey('syntax', '고등'),
    marketExamples: AXIS_MARKET,
    rungs: [
      audienceRung(1, 6, 'Axis Syntax', ['word_order', 'grammar_fix'], 'V6 = 고1 기본 경로(선행 초6~중1) — 고1 지문의 긴 문장을 어순 배열과 오류 고치기로 구조부터 읽는다'),
      audienceRung(2, 7, 'Axis Syntax', ['word_order', 'grammar_fix'], 'V7 = 고2~3 기본 경로(선행 중2~3) — 수능 수준 복문을 다시 짜고 고치며 구문을 굳힌다'),
      audienceRung(3, 8, 'Axis Syntax', ['word_order', 'grammar_fix'], 'V8 = 고3 상위(선행 고1) — 가장 긴 문장의 구조를 재배열하는 상위권 마무리 권'),
    ],
    accent: NEW_SERIES_ACCENT['axis-syntax'],
    intent: 'active',
    origin: { trigger: 'competition', evidence: `${EVIDENCE} V6: 58997 · V7: 74592 · V8: 136`, since: SINCE },
    retiredWhy: null,
  },
  {
    id: 'axis-grammar',
    brand: 'Axis Grammar',
    brandId: 'axis',
    short: 'GRAMMAR',
    kind: 'grammar',
    question: '어법 포인트를 가려내는가',
    marketSeries: marketSurvey('grammar', '고등'),
    marketExamples: AXIS_MARKET,
    rungs: [
      audienceRung(1, 6, 'Axis Grammar', ['grammar_choice', 'unit_grammar'], 'V6 = 고1 기본 경로(선행 초6~중1) — 학평 어법 포인트를 단원 문법과 어법 선택으로 하나씩 가려낸다'),
      audienceRung(2, 7, 'Axis Grammar', ['grammar_choice', 'unit_grammar'], 'V7 = 고2~3 기본 경로(선행 중2~3) — 수능 지문 속 어법 포인트를 골라내는 단계'),
      audienceRung(3, 8, 'Axis Grammar', ['grammar_choice', 'unit_grammar'], 'V8 = 고3 상위(선행 고1) — 고난도 지문의 어법 포인트를 가려내는 마무리 권(재고 79)'),
    ],
    accent: NEW_SERIES_ACCENT['axis-grammar'],
    intent: 'active',
    origin: { trigger: 'competition', evidence: `${EVIDENCE} V6: 18019 · V7: 15442 · V8: 79`, since: SINCE },
    retiredWhy: null,
  },
  {
    id: 'prime-voca',
    brand: 'Prime Voca',
    brandId: 'prime',
    short: 'VOCA',
    kind: 'vocab',
    question: '지문 문맥에서 낱말을 고르는가',
    marketSeries: marketSurvey('vocab', '고등'),
    marketExamples: PRIME_MARKET,
    rungs: [
      audienceRung(1, 6, 'Prime Voca', ['vocab_choice', 'unit_vocab'], 'V6 = 고1 기본 경로(선행 초6~중1) — 95~97% 요구선을 채우는 고교 필수 어휘를 문맥 속에서 고른다'),
      audienceRung(2, 7, 'Prime Voca', ['vocab_choice', 'unit_vocab'], 'V7 = 고2~3 기본 경로(선행 중2~3) — 98%+ 편한 칸에 필요한 수능 어휘를 문맥으로 익힌다'),
      audienceRung(3, 8, 'Prime Voca', ['vocab_choice', 'unit_vocab'], 'V8 = 고3 상위(선행 고1) — 98.6~99.3% 요구선의 고난도 어휘를 문맥에서 가려낸다'),
    ],
    accent: NEW_SERIES_ACCENT['prime-voca'],
    intent: 'active',
    origin: { trigger: 'competition', evidence: `${EVIDENCE} V6: 55750 · V7: 75772 · V8: 181`, since: SINCE },
    retiredWhy: null,
  },
  {
    id: 'prime-voca-recall',
    brand: 'Prime Voca Recall',
    brandId: 'prime',
    short: 'RECALL',
    kind: 'vocab',
    question: '낱말을 써서 인출하는가',
    marketSeries: marketSurvey('vocab', '고등'),
    marketExamples: PRIME_MARKET,
    rungs: [
      audienceRung(1, 6, 'Prime Voca Recall', ['blank_word'], 'V6 = 고1 기본 경로(선행 초6~중1) — 고르기 대신 빈칸에 직접 써서 고교 필수 어휘를 인출한다'),
      audienceRung(2, 7, 'Prime Voca Recall', ['blank_word'], 'V7 = 고2~3 기본 경로(선행 중2~3) — 수능 어휘를 써서 꺼내는 능동 인출 단계'),
      audienceRung(3, 8, 'Prime Voca Recall', ['blank_word'], 'V8 = 고3 상위(선행 고1) — 고난도 어휘를 써서 인출하는 마무리 권(재고 117)'),
    ],
    accent: NEW_SERIES_ACCENT['prime-voca-recall'],
    intent: 'active',
    origin: { trigger: 'competition', evidence: `${EVIDENCE} V6: 72437 · V7: 92287 · V8: 117`, since: SINCE },
    retiredWhy: null,
  },
]
