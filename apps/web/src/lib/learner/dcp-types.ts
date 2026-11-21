// apps/web/src/lib/learner/dcp-types.ts
//
// DCP 문항 유형의 **단일 출처** — 재생용(학습자가 푼다) vs 교재용(인쇄물에만 쓴다).
//
// ⚠️ 이 파일이 갈리면 화면·채점·처방이 서로 다른 유형 집합을 믿는다.
//    `dcp-playable-types.integration` 이 DB 에 실제로 저장된 유형과 이 목록을 대조한다 —
//    새 유형을 적재하면 그 회귀가 먼저 빨개진다(실제로 여러 번 그렇게 잡혔다).

/** 코어 2종 — 문단을 다시 읽어야 풀리는 유형. 가장 먼저 재생 지원이 붙었다. */
export const CORE_DCP_TYPES = ['order', 'insert'] as const

/**
 * 5지선다 계열 — **지문 하나 + 선택지 다섯**으로 푸는 유형(수능 대표 9종).
 *
 * 아홉이 한 목록인 이유는 편의가 아니라 실측이다. DB 에 저장된 것들의 모양이 **완전히 같다**:
 *   payload    `{passage, choices[5], stem_ko, underline, summary_sentence, choice_language}`
 * 모양이 같으므로 파서·플레이어·채점이 하나면 된다. 유형마다 화면을 따로 만들면
 * 아홉 벌이 조금씩 다르게 낡는다.
 */
export const CHOICE_DCP_TYPES = [
  'topic',
  'blank',
  'main_point',
  'title',
  'summary',
  'purpose',
  'implication',
  'content_match',
  'claim',

  // ── 심경·분위기 (2026-08-22 · 45문항) ────────────────────────────────
  // 만들 때는 `grade_dcp_item` 배열에 더하는 것을 빠뜨려 **정답을 맞혀도 오답으로 보였다**
  // (실측 프로브: 정답 제출 → `Unknown type`). 마이그레이션 `20260822140000` 이 두 배열에
  // `mood` 를 더해 계약 셋(파서·화면·채점)이 다 갖춰졌으므로 여기로 옮긴다.
  //
  // ⚠️ 같은 어긋남이 세 번째였다. `dcp-grade-records.integration` 이 이제 **재생용 선택지
  //   유형을 전부 실제로 제출해 본다** — 목록이 또 갈리면 그 테스트가 먼저 빨개진다.
  'mood',

  // ── 장문 ② 서사문 43~45 (2026-08-22) ────────────────────────────────
  // 같은 모양을 쓴다 — 지문 하나 + 선택지 다섯 + `{answer, rationale_ko}`.
  // **다른 점은 지문 길이뿐이다**(300어 안팎, 문단 4개). 그래서 화면·채점은 그대로 쓰고
  // 조합기만 창을 갈랐다(`compose-unit.CSAT_LONG_ITEM_WORDS`).
  //
  // ⚠️ 44번(지칭)은 선택지가 **지문에서 그대로 따온 구절**이다. 지금 화면은 지문 안에
  //    ①~⑤ 표시를 찍지 않으므로 학습자가 구절을 눈으로 찾아야 한다 — 시험지보다 어렵다.
  //    적재기가 "지문에 그대로 없는 구절" 을 반려하므로 찾을 수는 있다.
  'long_order',
  'long_reference',
  'long_match',

  // ── 장문 ① 설명문 41~42 (2026-08-22) ────────────────────────────────
  // 같은 선택지 모양. ⚠️ `long_vocab` 은 **지문을 고쳐서 저장한다** — 낱말 하나를 문맥과
  //   어긋나게 바꿔 놓은 판이 학습자가 보는 지문이고, 선택지는 그 지문에서 따온 구절이다.
  //   원본을 저장하면 학습자가 찾을 것이 없다(적재기가 포함 여부를 검사한다).
  'long_title',
  'long_vocab',

  // ── 글의 순서 다섯 선지형(수능 36 · 37번 · 2026-11-20 작업 A) ─────────────
  // payload `{passage, intro, parts{A,B,C}, choices[5](고정 차례), stem_ko}` — passage 가 「주어진 글\n\n(A) …\n\n(B) …\n\n(C) …」
  // 이라 선택지 화면이 그대로 받는다(문단은 빈 줄로 나눠 그린다 · DcpItems.PassageBody). 채점은 은행 `bank_grade_item` 의
  // 선지형 목록(마이그레이션 20261120200000_bank_order_choice)이 {choice} = answer_key.answer 로 한다.
  'order_choice',

  // ── 짧은 글 지칭(학평 단일 지문 꼴 · 밑줄 다섯 · 지칭 규격 판정 2026-11-21 20:45) ─────────
  // long_reference 와 같은 payload `{passage, choices[5], stem_ko, referents}` · 칸 R1-D1(bank.FACTORY_TYPE_LEVELS).
  // DB CHECK · bank_grade_item 선지형 목록에 'refer' 가 들어가야 실을 수 있다(작업 A 마이그레이션) — 그 전엔 은행에 행이 없다.
  'refer',
] as const

/**
 * 은행 꼭지(bank_lesson_items)에서만 선택지 화면으로 푸는 유형 — 처방 · 공장 연습(parseItem · grade_dcp_item)은 받지 않는다.
 * 무관한 문장 `irrelevant`: 저장 꼴 `{intro, sentences[5]}` · answer_key `{position}` 을 parseBankItem 이 선택지 꼴로 바꾼다
 * (지문 = intro + ①~⑤ 문장 · 선택지 = 다섯 문장). 제출은 {choice: 1..5} = position.
 */
export const BANK_CHOICE_DCP_TYPES = ['irrelevant'] as const

/**
 * 선택지 갈래에 있지만 **은행 채점(bank_grade_item)만** 받는 유형 — 일반 채점 grade_dcp_item 은 모른다('Unknown type').
 * 그래서 parseItem(처방 · 공장 연습)은 버리고 parseBankItem 만 받는다. dcp-grade-records.integration 의 grade_dcp_item 대조에서도 뺀다.
 */
export const BANK_GRADED_ONLY_CHOICE_TYPES: readonly ChoiceDcpType[] = ['order_choice', 'refer']
export const isBankGradedOnlyType = (type: unknown): boolean =>
  typeof type === 'string' && (BANK_GRADED_ONLY_CHOICE_TYPES as readonly string[]).includes(type)
export type BankChoiceDcpType = (typeof BANK_CHOICE_DCP_TYPES)[number]
export function isBankChoiceDcpType(type: unknown): type is BankChoiceDcpType {
  return typeof type === 'string' && (BANK_CHOICE_DCP_TYPES as readonly string[]).includes(type)
}

/** 학습자가 실제로 푸는 유형 전체. */
export const PLAYABLE_DCP_TYPES = [...CORE_DCP_TYPES, ...CHOICE_DCP_TYPES] as const

/**
 * 교재(인쇄물)에만 쓰는 유형 — 학습자 화면에는 나가지 않는다.
 *
 * 지우면 안 된다. 교재 조판이 이 재고를 쓴다.
 */
export const TEXTBOOK_ONLY_DCP_TYPES = [
  'irrelevant',
  'word_order',
  'vocab_choice',
  // 2026-08-21 적재. **이 회귀가 실제로 잡아 냈다** — 580행을 넣은 직후 통합 테스트가
  // "분류되지 않은 유형 grammar_choice" 로 실패했고, 그래서 이 줄이 생겼다.
  'grammar_choice',

  // ── 학교 시험 축 4종 (2026-08-22 · 문항 10,239) ──────────────────────
  // 같은 회귀가 **세 번째로** 잡았다. 이 넷은 `SERIES_SPINE` 4단(중3)이 실제로 쓰는
  // 유형이라 서가에도 보이고 교재도 된다 — 그런데도 여기(교재 전용)에 두는 근거는
  // **payload 실측**이다. 위 선택지 갈래는 지문 + 선택지 5개를 요구하는데:
  //
  //   blank_word   3,564 — choices 0건 · passage 0건 · answer 0건 (답을 써 넣는 단답)
  //   grammar_fix  2,540 — 위와 같음
  //   unit_vocab   2,848 — choices 있음 · **선택지가 5개인 것 0건** · passage 0건
  //   unit_grammar 1,287 — 위와 같음
  //
  // 즉 `parseItem` 이 넷 다 `null` 로 버린다. 재생용 목록에 넣으면 "풀 수 있다" 고 적히고
  // 실제로는 한 문항도 안 나오는, **이 파일이 막으려던 바로 그 상태**가 된다.
  // 옮기려면 목록이 아니라 **입력 화면 + `grade_dcp_item` 채점 규칙**을 먼저 만들어야 한다.
  'blank_word',
  'grammar_fix',
  'unit_vocab',
  'unit_grammar',
] as const

export type CoreDcpType = (typeof CORE_DCP_TYPES)[number]
export type ChoiceDcpType = (typeof CHOICE_DCP_TYPES)[number]
export type PlayableDcpType = (typeof PLAYABLE_DCP_TYPES)[number]
export type TextbookOnlyDcpType = (typeof TEXTBOOK_ONLY_DCP_TYPES)[number]

/** 학습자가 풀 수 있는 유형인가. */
export function isPlayableDcpType(type: unknown): type is PlayableDcpType {
  return typeof type === 'string' && (PLAYABLE_DCP_TYPES as readonly string[]).includes(type)
}

/** 5지선다 계열인가 — 화면·채점이 한 벌로 처리하는 묶음. */
export function isChoiceDcpType(type: unknown): type is ChoiceDcpType {
  return typeof type === 'string' && (CHOICE_DCP_TYPES as readonly string[]).includes(type)
}

/** 두 갈래 어디에도 없는 유형 — 분류가 안 된 것이다. */
export function isClassifiedDcpType(type: string): boolean {
  return (
    (PLAYABLE_DCP_TYPES as readonly string[]).includes(type) ||
    (TEXTBOOK_ONLY_DCP_TYPES as readonly string[]).includes(type)
  )
}
