// apps/web/src/lib/factory/source-slots/demand-proposals.ts
//
// 수요원별 「제안값」. 확정 계획이 아니다. 문서나 코드에서 읽히는 근거가 있는 값만 넣고, 근거가 없으면 null 로 둔다.
// 확정값은 리드가 DB 에 넣는다. DEMAND_SOURCES(demand-sources.ts)의 계획 값은 바꾸지 않는다.
import type { SlotType } from './definition'

export interface DemandProposal {
  demandId: string
  books: number | null
  passagesPerBook: number | null
  itemsPerBook: number | null
  typeShares: Partial<Record<SlotType, number>> | null
  evidence: string
}

export const DEMAND_PROPOSALS_REV = 'demand-proposals-1.0' as const

export const DEMAND_PROPOSALS: readonly DemandProposal[] = [
  {
    demandId: 'learning_map',
    books: null, // 칸 수 × 2권
    passagesPerBook: 16,
    itemsPerBook: 16,
    typeShares: null,
    evidence:
      'F1_DESIGN_bank-skeleton.md:29 — 꼭지 8 × 서로 다른 글 2문항 = 16문항 · 한 품목 안에 같은 글 두 번 없음 → 지문 16. 권수는 definition.ts BOOKS_PER_SLOT 2 × 칸.',
  },
  {
    demandId: 'series_reading',
    books: 7,
    passagesPerBook: 60,
    itemsPerBook: 60,
    typeShares: null,
    evidence:
      'compose-unit.ts:3,20,41,410 — 「문항 자체가 지문」 · 한 단원 안 원글은 서로 달라야 한다 → 권당 지문 ≈ 문항 수 60(상한 쪽 제안). series-catalog.ts:28 60문항 · SERIES_SPINE 7단. 유형별 몫의 근거는 없다.',
  },
  {
    demandId: 'series_vocab',
    books: 6,
    passagesPerBook: null,
    itemsPerBook: 60,
    typeShares: null,
    evidence:
      'series-catalog.ts:112-122 — V2~V7 6권 · 60문항. 단원 문항(unit_vocab · blank_word)은 낱말이나 문장 단위라 권당 지문 수를 정할 근거가 없다.',
  },
  {
    demandId: 'series_syntax',
    books: 6,
    passagesPerBook: null,
    itemsPerBook: 60,
    typeShares: null,
    evidence:
      'series-catalog.ts:129-139 — V2~V7 6권 · 60문항. grammar_fix · unit_grammar · word_order 는 문장 단위라 권당 지문 수를 정할 근거가 없다.',
  },
  {
    demandId: 'other_pipeline',
    books: null,
    passagesPerBook: null,
    itemsPerBook: null,
    typeShares: null,
    evidence:
      'F0_PROGRAM_factory-redesign.md:61 — 시중 교재의 「종류」(유형편 · 독해 기본 · 구문 · 어휘 · 듣기 · 모의고사형)마다 같은 쓰임의 품목을 두라는 말뿐이고 권수 값이 없다. MARKET_SERIES_TOTAL 22 는 시장 실측이지 우리 계획이 아니다.',
  },
] as const
