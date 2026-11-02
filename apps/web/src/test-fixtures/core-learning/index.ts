// apps/web/src/test-fixtures/core-learning/index.ts
//
// T-0505 — CORE-LEARNING-FIRST-20261102 v1 Core 1/2 테스트용 **합성** 고정값(실제 학습자 · DB 행 아님).
// 모양은 아래 SOURCES 가 가리키는 실제 정의를 그대로 따른다. 자체 검사(__tests__/fixtures.test.ts)가
// 그 줄을 다시 읽어 모양이 어긋나면 실패한다. 제품 코드가 아니다 — 테스트에서만 import 한다.
//
// 주의(계약 Core 2 「Critical observed format difference」):
//   grade_dcp_item 은 정답이면 answer_key 에 해설 3필드만 싣고 answer 번호는 싣지 않는다.
//   오답이면 answer_key 전체(answer 포함)를 싣는다. 정답 응답에서 번호를 추측하지 않는다.

import type { CentralMeaningRow } from '@/lib/learner/article-practice-contract'
import type { ReadingGoalLoad, ReadingGoalRevision } from '@/lib/learner/reading-goals/types'

/** 고정값이 따르는 실제 정의(경로 · 줄 · 그 줄에 있어야 하는 글자). 자체 검사가 그대로 대조한다. */
export const SOURCES = {
  gradeReturn: {
    file: 'supabase/migrations/20260920120000_grade_dcp_band_is_fit_not_eligibility.sql',
    line: 94,
    text: "RETURN jsonb_build_object('correct', v_correct, 'attempt_id', v_attempt_id,",
  },
  gradeCorrectExplanations: {
    file: 'supabase/migrations/20260920120000_grade_dcp_band_is_fit_not_eligibility.sql',
    line: 97,
    text: "'explanation_ko',     it.answer_key->>'explanation_ko',",
  },
  gradeWrongFullKey: {
    file: 'supabase/migrations/20260920120000_grade_dcp_band_is_fit_not_eligibility.sql',
    line: 100,
    text: 'ELSE it.answer_key END);',
  },
  gradeChoiceDomain: {
    file: 'supabase/migrations/20260920120000_grade_dcp_band_is_fit_not_eligibility.sql',
    line: 85,
    text: "IF (p_answer->>'choice') !~ '^[1-5]$' THEN RAISE EXCEPTION 'Bad choice'; END IF;",
  },
  submitChoiceDomain: {
    file: 'supabase/migrations/20261027201103_r0_submit_article_practice.sql',
    line: 33,
    text: "IF p_choice IS NULL OR p_choice < 1 OR p_choice > 5 THEN RAISE EXCEPTION 'Bad choice'; END IF;",
  },
  articleGetterPayload: {
    file: 'supabase/migrations/20261101033834_dishup_reviewed_article_practice_two_items_20261101.sql',
    line: 181,
    text: "'choices', d.payload->'choices',",
  },
  articleRow: {
    file: 'apps/web/src/lib/learner/article-practice-contract.ts',
    line: 63,
    text: 'export interface CentralMeaningRow {',
  },
  appChoiceDomain: {
    file: 'apps/web/src/lib/learner/article-practice-contract.ts',
    line: 56,
    text: 'export function readCentralMeaningChoice(choice: unknown): number | null {',
  },
  goalRevision: {
    file: 'apps/web/src/lib/learner/reading-goals/types.ts',
    line: 14,
    text: 'export interface ReadingGoalRevision {',
  },
  goalLoad: {
    file: 'apps/web/src/lib/learner/reading-goals/types.ts',
    line: 26,
    text: 'export type ReadingGoalLoad =',
  },
} as const

// ── 합성 식별자(소문자 uuid · 실제 행과 겹치지 않는 0 접두) ─────────────────────
export const OWNER_ID = '00000000-0000-4000-8000-0000000000a1'
export const FOREIGN_OWNER_ID = '00000000-0000-4000-8000-0000000000b2'
export const ARTICLE_ID = '00000000-0000-4000-8000-00000000c001'
export const TEXT_ID = '00000000-0000-4000-8000-00000000d001'
export const ATTEMPT_CORRECT_ID = '00000000-0000-4000-8000-00000000e001'
export const ATTEMPT_WRONG_ID = '00000000-0000-4000-8000-00000000e002'

const PASSAGE =
  'Town gardens once grew only flowers. Today many of them also grow vegetables that neighbors share, and volunteers teach children how food is grown.'

// ── 공개 기사 1편 + 제시(passage · stem_ko · choices) — 네 유형 ─────────────────
// article_practice_items(p_article_id) 의 RETURNS TABLE(id, type, paragraph_idx, payload{passage, stem_ko, choices, choice_language?}) 모양.
export const ARTICLE = { id: ARTICLE_ID, status: 'published', textId: TEXT_ID, body: PASSAGE } as const

export const ARTICLE_ROWS = [
  {
    id: '00000000-0000-4000-8000-00000000f001',
    type: 'title',
    paragraph_idx: 0,
    payload: {
      passage: PASSAGE,
      stem_ko: '글의 제목으로 가장 적절한 것은?',
      choices: ['Gardens That Feed a Neighborhood', 'The History of Flowers', 'Why Children Dislike Vegetables', 'Selling Vegetables for Profit', 'A Town Without Volunteers'],
      choice_language: 'en',
    },
  },
  {
    id: '00000000-0000-4000-8000-00000000f002',
    type: 'topic',
    paragraph_idx: 0,
    payload: {
      passage: PASSAGE,
      stem_ko: '글의 주제로 가장 적절한 것은?',
      choices: ['꽃 재배의 역사', '이웃과 나누는 텃밭의 역할', '채소 가격의 변화', '자원봉사의 어려움', '아이들의 식습관 문제'],
    },
  },
  {
    id: '00000000-0000-4000-8000-00000000f003',
    type: 'blank',
    paragraph_idx: 0,
    payload: {
      passage: PASSAGE.replace('share', '_____'),
      stem_ko: '빈칸에 들어갈 말로 가장 적절한 것은?',
      choices: ['sell', 'share', 'hide', 'waste', 'import'],
      choice_language: 'en',
    },
  },
  {
    id: '00000000-0000-4000-8000-00000000f004',
    type: 'content_match',
    paragraph_idx: 0,
    payload: {
      passage: PASSAGE,
      stem_ko: '글의 내용과 일치하는 것은?',
      choices: ['정원에는 꽃만 자란다.', '채소는 이웃과 나눈다.', '아이들은 정원에 올 수 없다.', '자원봉사자는 없다.', '채소를 수입한다.'],
    },
  },
] as const

/** 앱이 받는 화면 행(keepCentralMeaningRows 결과와 같아야 한다) */
export const CENTRAL_MEANING_ROWS: CentralMeaningRow[] = ARTICLE_ROWS.map((r) => ({
  id: r.id,
  type: r.type,
  payload: {
    passage: r.payload.passage,
    stem_ko: r.payload.stem_ko,
    choices: [...r.payload.choices],
    ...('choice_language' in r.payload ? { choice_language: r.payload.choice_language } : {}),
  },
}))

// ── 채점 응답(grade_dcp_item 반환 jsonb 그대로 · submit_article_practice 가 그대로 돌려준다) ──
/** 정답: answer_key 에 해설 3필드만 — answer 번호 없음(jsonb_strip_nulls 로 빈 필드는 빠진다) */
export const GRADE_CORRECT = {
  correct: true,
  attempt_id: ATTEMPT_CORRECT_ID,
  answer_key: {
    explanation_ko: '텃밭이 이웃과 채소를 나누는 공간이 되었다는 것이 글의 중심이다.',
    explanation_writer: '출제자는 꽃(과거)과 채소 나눔(현재)의 대비로 주제를 드러냈다.',
    rationale_ko: '둘째 문장 “also grow vegetables that neighbors share”가 근거다.',
  },
} as const

/** 정답 + 해설 일부만 저장된 문항(strip_nulls 로 빠진 필드) — 반환된 것만 보관해야 한다 */
export const GRADE_CORRECT_PARTIAL = {
  correct: true,
  attempt_id: ATTEMPT_CORRECT_ID,
  answer_key: { rationale_ko: '둘째 문장이 근거다.' },
} as const

/** 오답: answer_key 전체(answer 1..5 포함) */
export const GRADE_WRONG = {
  correct: false,
  attempt_id: ATTEMPT_WRONG_ID,
  answer_key: {
    answer: 2,
    explanation_ko: '텃밭이 이웃과 채소를 나누는 공간이 되었다는 것이 글의 중심이다.',
    explanation_writer: '출제자는 꽃(과거)과 채소 나눔(현재)의 대비로 주제를 드러냈다.',
    rationale_ko: '둘째 문장 “also grow vegetables that neighbors share”가 근거다.',
  },
} as const

/** 같은 문항(topic, 정답 2번)에 대한 제출 — 정답 2 · 오답 4 */
export const SUBMISSIONS = {
  correct: { articleId: ARTICLE_ID, textId: TEXT_ID, itemId: ARTICLE_ROWS[1].id, choice: 2, grade: GRADE_CORRECT },
  wrong: { articleId: ARTICLE_ID, textId: TEXT_ID, itemId: ARTICLE_ROWS[1].id, choice: 4, grade: GRADE_WRONG },
} as const

// ── 선택 번호: 제출은 1..5(submit_article_practice · grade_dcp_item), 정규화 저장은 0-based ─────────
/** [제출 번호 1..5, 0-based 색인] 다섯 쌍 + 범위 밖 반례 */
export const CHOICE_PAIRS: ReadonlyArray<readonly [submitted: 1 | 2 | 3 | 4 | 5, zeroBased: 0 | 1 | 2 | 3 | 4]> = [
  [1, 0],
  [2, 1],
  [3, 2],
  [4, 3],
  [5, 4],
]
/** 제출 쪽에서 거부돼야 하는 값(0-based 값을 그대로 보낸 실수 포함) */
export const INVALID_SUBMITTED_CHOICES: readonly unknown[] = [0, 6, -1, 2.5, '2', null, undefined]

// ── 읽기 목표 개정(C-RD1 v1) — active · paused · stale · revised · foreign ─────────────────────
const rev = (r: Omit<ReadingGoalRevision, 'templateId' | 'templateVersion'>): ReadingGoalRevision => ({ ...r, templateId: 'C-RD1', templateVersion: 1 })

const GOAL_A = '00000000-0000-4000-8000-0000000a0001' // create → pause → resume
const GOAL_B = '00000000-0000-4000-8000-0000000b0001' // create → pause
const GOAL_C = '00000000-0000-4000-8000-0000000c0001' // create
const GOAL_F = '00000000-0000-4000-8000-0000000f0001' // 다른 주인

export const GOAL_REVISIONS = {
  /** 지금 활성 · 개정 1회뿐 */
  active: rev({ goalId: GOAL_C, revision: 1, previousRevision: null, action: 'create', lifecycle: 'active', recordedAt: '2026-11-01T01:00:00.000Z', requestKey: '00000000-0000-4000-8000-000000c00001' }),
  /** 최신이 pause — 선택 불가 */
  paused: rev({ goalId: GOAL_B, revision: 2, previousRevision: 1, action: 'pause', lifecycle: 'paused', recordedAt: '2026-11-01T02:00:00.000Z', requestKey: '00000000-0000-4000-8000-000000b00002' }),
  /** 같은 목표의 예전 개정(최신 아님) — 이 번호로 묶으면 거부 */
  stale: rev({ goalId: GOAL_A, revision: 1, previousRevision: null, action: 'create', lifecycle: 'active', recordedAt: '2026-11-01T00:00:00.000Z', requestKey: '00000000-0000-4000-8000-000000a00001' }),
  /** 같은 목표가 pause → resume 으로 개정된 최신 활성 */
  revised: rev({ goalId: GOAL_A, revision: 3, previousRevision: 2, action: 'resume', lifecycle: 'active', recordedAt: '2026-11-01T03:00:00.000Z', requestKey: '00000000-0000-4000-8000-000000a00003' }),
  /** 다른 주인의 활성 목표 — 이 학습자 화면에서 고를 수 없다 */
  foreign: rev({ goalId: GOAL_F, revision: 1, previousRevision: null, action: 'create', lifecycle: 'active', recordedAt: '2026-11-01T04:00:00.000Z', requestKey: '00000000-0000-4000-8000-000000f00001' }),
} as const

const GOAL_A_PAUSE = rev({ goalId: GOAL_A, revision: 2, previousRevision: 1, action: 'pause', lifecycle: 'paused', recordedAt: '2026-11-01T02:30:00.000Z', requestKey: '00000000-0000-4000-8000-000000a00002' })
const GOAL_B_CREATE = rev({ goalId: GOAL_B, revision: 1, previousRevision: null, action: 'create', lifecycle: 'active', recordedAt: '2026-11-01T01:30:00.000Z', requestKey: '00000000-0000-4000-8000-000000b00001' })

/** 이 학습자의 load 결과(goals = 목표별 최신 · history = 전체) — 고를 수 있는 것은 active · revised 둘 */
export const OWN_GOAL_LOAD: ReadingGoalLoad = {
  state: 'own',
  ownerId: OWNER_ID,
  goals: [GOAL_REVISIONS.revised, GOAL_REVISIONS.paused, GOAL_REVISIONS.active],
  history: [GOAL_REVISIONS.stale, GOAL_A_PAUSE, GOAL_REVISIONS.revised, GOAL_B_CREATE, GOAL_REVISIONS.paused, GOAL_REVISIONS.active],
}

/** 다른 주인의 load — expectedOwnerId=OWNER_ID 로 받으면 owner_mismatch 여야 한다 */
export const FOREIGN_GOAL_LOAD: ReadingGoalLoad = {
  state: 'own',
  ownerId: FOREIGN_OWNER_ID,
  goals: [GOAL_REVISIONS.foreign],
  history: [GOAL_REVISIONS.foreign],
}

/** Core 1 선택 판정 기대값(목표 · 개정 → 허용 여부) */
export const GOAL_SELECTION_EXPECTED = [
  { name: 'active', goalId: GOAL_C, revision: 1, selectable: true },
  { name: 'revised', goalId: GOAL_A, revision: 3, selectable: true },
  { name: 'paused', goalId: GOAL_B, revision: 2, selectable: false },
  { name: 'stale', goalId: GOAL_A, revision: 1, selectable: false },
  { name: 'foreign', goalId: GOAL_F, revision: 1, selectable: false },
] as const
