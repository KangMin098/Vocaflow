// packages/library-pipeline/src/textbook/series-defs/csat.ts
//
// **수능 구간 시리즈** — 브랜드 포트폴리오(2026-12-05 · docs/proposals/brand-portfolio-20261205).
// `SERIES_CATALOG` 가 이 배열을 모은다. 이 파일은 구간 담당만 고친다.
//
// 재측정 2026-12-05 `textbook_shelf_inventory()` — 단마다 그 권 유형의 문항 합(portfolio.json 과 같다):
//   Apex Reading   V7 337
//   Apex Logic     V7 46,905 · V8 542
//   Zenith Grammar V7 71,438 · V8 181
//   Zenith Voca    V7 168,059 · V8 298
//   Sprint Mini    V7 242,477
//   Sprint Peak    V7 39,947 · V8 512
// 모든 단이 한 권 몫(60) 이상이고, 선언한 유형 중 재고 0 인 것은 없다.

import type { SeriesDef } from '../series-catalog'
import { marketSurvey } from '../market-survey'
import { NEW_SERIES_ACCENT } from './accents'
import { audienceRung } from './rung'

const EVIDENCE = 'docs/proposals/brand-portfolio-20261205/README.md 1절 + 단별 재고'
const SINCE = '2026-12-05'

const APEX_MARKET = ['자이스토리 영어 독해(수경출판사)', '수능특강 영어(EBS)', '수능 SYNC 기본/실전(NE능률)', '마더텅 수능기출문제집']
const ZENITH_MARKET = ['어법끝(쎄듀)', '어휘끝 수능(쎄듀, 2026 개정)', '워드마스터 수능 2000(이투스북)']
const SPRINT_MARKET = ['수능 SYNC MINI(NE능률)', '마더텅 20분 미니모의고사', '자이스토리 고난도 영어 독해(수경출판사)', '수능완성(EBS)']

export const CSAT_SERIES: readonly SeriesDef[] = [
  {
    id: 'apex-reading',
    brand: 'Apex Reading',
    brandId: 'apex',
    short: 'READING',
    kind: 'exam',
    question: '수능 유형별로 정답 근거를 잡는가',
    marketSeries: marketSurvey('exam', '수능'),
    marketExamples: APEX_MARKET,
    rungs: [
      audienceRung(
        1,
        7,
        'Apex Reading',
        ['title', 'topic', 'blank', 'content_match', 'main_point', 'claim', 'purpose', 'summary'],
        'V7 = 고2~3 기본 경로(선행 중2~3) — 98%+ 편한 칸의 수능 대의·세부 유형에서 정답 근거를 짚는다',
      ),
    ],
    accent: NEW_SERIES_ACCENT['apex-reading'],
    intent: 'active',
    origin: { trigger: 'competition', evidence: `${EVIDENCE} V7: 337`, since: SINCE },
    retiredWhy: null,
  },
  {
    id: 'apex-logic',
    brand: 'Apex Logic',
    brandId: 'apex',
    short: 'LOGIC',
    kind: 'exam',
    question: '수능 순서·삽입·무관 문장을 푸는가',
    marketSeries: marketSurvey('exam', '수능'),
    marketExamples: APEX_MARKET,
    rungs: [
      audienceRung(1, 7, 'Apex Logic', ['order', 'insert', 'irrelevant'], 'V7 = 고2~3 기본 경로(선행 중2~3) — 수능 순서·삽입·무관 문장을 단서 중심으로 푼다'),
      audienceRung(2, 8, 'Apex Logic', ['order', 'insert', 'irrelevant'], 'V8 = 고3 상위(선행 고1) — 98.6~99.3% 요구선의 고난도 흐름 문항으로 상위 등급을 겨눈다'),
    ],
    accent: NEW_SERIES_ACCENT['apex-logic'],
    intent: 'active',
    origin: { trigger: 'competition', evidence: `${EVIDENCE} V7: 46905 · V8: 542`, since: SINCE },
    retiredWhy: null,
  },
  {
    id: 'zenith-grammar',
    brand: 'Zenith Grammar',
    brandId: 'zenith',
    short: 'GRAMMAR',
    kind: 'grammar',
    question: '수능 어법 문항을 가려내고 고치는가',
    marketSeries: marketSurvey('grammar', '수능'),
    marketExamples: ZENITH_MARKET,
    rungs: [
      audienceRung(1, 7, 'Zenith Grammar', ['grammar_choice', 'unit_grammar', 'grammar_fix'], 'V7 = 고2~3 기본 경로(선행 중2~3) — 수능 어법 포인트를 고르고 직접 고치는 단계'),
      audienceRung(2, 8, 'Zenith Grammar', ['grammar_choice', 'unit_grammar', 'grammar_fix'], 'V8 = 고3 상위(선행 고1) — 고난도 지문의 어법을 가려내고 고치는 마무리 권'),
    ],
    accent: NEW_SERIES_ACCENT['zenith-grammar'],
    intent: 'active',
    origin: { trigger: 'competition', evidence: `${EVIDENCE} V7: 71438 · V8: 181`, since: SINCE },
    retiredWhy: null,
  },
  {
    id: 'zenith-voca',
    brand: 'Zenith Voca',
    brandId: 'zenith',
    short: 'VOCA',
    kind: 'vocab',
    question: '수능 지문 어휘를 고르고 쓰는가',
    marketSeries: marketSurvey('vocab', '수능'),
    marketExamples: ZENITH_MARKET,
    rungs: [
      audienceRung(1, 7, 'Zenith Voca', ['vocab_choice', 'unit_vocab', 'blank_word'], 'V7 = 고2~3 기본 경로(선행 중2~3) — 98%+ 칸을 채우는 수능 어휘를 고르고 써서 익힌다'),
      audienceRung(2, 8, 'Zenith Voca', ['vocab_choice', 'unit_vocab', 'blank_word'], 'V8 = 고3 상위(선행 고1) — 98.6~99.3% 요구선의 고난도 수능 어휘를 고르고 쓴다'),
    ],
    accent: NEW_SERIES_ACCENT['zenith-voca'],
    intent: 'active',
    origin: { trigger: 'competition', evidence: `${EVIDENCE} V7: 168059 · V8: 298`, since: SINCE },
    retiredWhy: null,
  },
  {
    id: 'sprint-mini',
    brand: 'Sprint Mini',
    brandId: 'sprint',
    short: 'MINI',
    kind: 'exam',
    question: '매일 전 유형을 섞어 실전 감각을 유지하는가',
    marketSeries: marketSurvey('exam', '수능'),
    marketExamples: SPRINT_MARKET,
    rungs: [
      audienceRung(
        1,
        7,
        'Sprint Mini',
        [
          'title', 'topic', 'blank', 'content_match', 'main_point', 'claim', 'purpose', 'summary',
          'order', 'insert', 'irrelevant', 'vocab_choice', 'grammar_fix', 'word_order', 'grammar_choice', 'blank_word',
        ],
        'V7 = 고2~3 기본 경로(선행 중2~3) — 수능 전 유형을 하루치 미니 모의고사로 섞어 실전 감각을 유지한다',
      ),
    ],
    accent: NEW_SERIES_ACCENT['sprint-mini'],
    intent: 'active',
    origin: { trigger: 'competition', evidence: `${EVIDENCE} V7: 242477`, since: SINCE },
    retiredWhy: null,
  },
  {
    id: 'sprint-peak',
    brand: 'Sprint Peak',
    brandId: 'sprint',
    short: 'PEAK',
    kind: 'exam',
    question: '오답률 높은 빈칸·순서·삽입을 뚫는가',
    marketSeries: marketSurvey('exam', '수능'),
    marketExamples: SPRINT_MARKET,
    rungs: [
      audienceRung(1, 7, 'Sprint Peak', ['blank', 'order', 'insert', 'summary'], 'V7 = 고2~3 기본 경로(선행 중2~3) — 오답률 높은 빈칸·순서·삽입·요약을 집중해서 뚫는다'),
      audienceRung(2, 8, 'Sprint Peak', ['order', 'insert'], 'V8 = 고3 상위(선행 고1) — 고난도 순서·삽입만 모은 최상위 마무리 권(V8 에는 빈칸·요약 재고가 없다)'),
    ],
    accent: NEW_SERIES_ACCENT['sprint-peak'],
    intent: 'active',
    origin: { trigger: 'competition', evidence: `${EVIDENCE} V7: 39947 · V8: 512`, since: SINCE },
    retiredWhy: null,
  },
]
