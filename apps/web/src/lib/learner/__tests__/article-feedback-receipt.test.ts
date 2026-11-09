// apps/web/src/lib/learner/__tests__/article-feedback-receipt.test.ts
// @vitest-environment node
// T-0503 Core 2 — 동결 인터페이스(T-0502 INTERFACE.md · 1b578caf · sha256 710ab734…)에 맞춘 앱 쪽 영수증 제출 · 읽기 · 화면.
// 실제 submitArticlePractice · readArticlePracticeReceipt · /practice/receipt/[attemptId] page 를 부른다.
// 대역: Supabase 서버 클라이언트(합성 응답 · rpc 호출 기록) · server-only. 고정값은 T-0505 공용 합성 고정값만 쓴다.
// 설치 전 제안이다 — 공유 DB 적용 · 실제 Auth · 실제 학습자 쓰기 0. RECEIPT_CSS · RECEIPT_SHOTS 를 주면 PC 1280/1440 을 잰다.
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { renderToString } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import {
  ARTICLE,
  ARTICLE_ROWS,
  ATTEMPT_CORRECT_ID,
  ATTEMPT_WRONG_ID,
  GRADE_CORRECT,
  GRADE_CORRECT_PARTIAL,
  GRADE_WRONG,
  OWNER_ID,
  OWN_GOAL_LOAD,
  SUBMISSIONS,
  TEXT_ID,
} from '@/test-fixtures/core-learning'

type Res = { data: unknown; error: unknown }
const MISSING = (fn: string): Res => ({ data: null, error: { code: 'PGRST202', message: `Could not find the function public.${fn}` } })

const st = vi.hoisted(() => ({
  user: null as string | null,
  calls: [] as Array<{ fn: string; args: Record<string, unknown> }>,
  responses: {} as Record<string, unknown>,
  throwOn: null as string | null,
  rows: null as unknown[] | null,
}))

vi.mock('server-only', () => ({}))
vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({
    auth: { getUser: async () => ({ data: { user: st.user ? { id: st.user } : null }, error: null }) },
    from: (t: string) => {
      const q: Record<string, unknown> = {}
      for (const m of ['select', 'eq', 'order', 'limit', 'in']) q[m] = () => q
      q.maybeSingle = async () => ({
        data: t === 'user_profiles' ? { status: 'active' } : t === 'texts' ? { id: TEXT_ID } : t === 'library_articles' ? { content: ARTICLE.body } : null,
        error: null,
      })
      // 마커 조회는 order → limit(행 배열) — maybeSingle 과 같은 답을 배열로(article-text-duplicates.test.ts)
      q.limit = async () => ({ data: t === 'texts' ? [{ id: TEXT_ID }] : [], error: null })
      return q
    },
    rpc: async (fn: string, args: Record<string, unknown>) => {
      st.calls.push({ fn, args: JSON.parse(JSON.stringify(args ?? {})) })
      if (st.throwOn === fn) throw new Error('network down')
      if (fn === 'get_chapter_content') return { data: ARTICLE.body, error: null }
      if (fn === 'article_practice_items') return { data: JSON.parse(JSON.stringify(st.rows ?? ARTICLE_ROWS)), error: null }
      if (fn in st.responses) return st.responses[fn]
      return MISSING(fn)
    },
  }),
}))

import { submitArticlePractice } from '../article-practice-actions'
import { choiceLabel, parseReceipt } from '../article-feedback-receipt/parse'
import { readArticlePracticeReceipt } from '../article-feedback-receipt/repository.server'
import ReceiptPage from '@/app/(main)/practice/receipt/[attemptId]/page'
import { StoryAuthSourceContext, type StoryAuthSource } from '@/components/library/story/use-story-auth-guard'
import { createElement } from 'react'

/** 통제된 브라우저 신원 — known 이 주어지면 그 신원으로 확인된 상태에서 그린다(undefined = 아직 확인 전) */
const authAs = (known: string | null | undefined): StoryAuthSource => ({ subscribe: () => () => {}, currentUserId: async () => known ?? null, testOnlyKnownUserId: () => known })
/** known: 'checking' = 아직 확인 전(기본값 매개변수와 섞이지 않게 문자열로) */
const renderPage = async (id: string, known: string | null = OWNER_ID) =>
  renderToString(createElement(StoryAuthSourceContext.Provider, { value: authAs(known === 'checking' ? undefined : known) }, await ReceiptPage({ params: { attemptId: id } })))

const CTX = { articleId: ARTICLE.id, textId: TEXT_ID, ownerId: OWNER_ID }
const ITEM = SUBMISSIONS.correct.itemId
const PRESENTED = ARTICLE_ROWS[1].payload
const SUBMIT_FNS = ['submit_article_practice', 'submit_article_practice_receipted', 'submit_article_practice_with_goal', 'submit_article_practice_with_goal_receipted']
const submitCalls = () => st.calls.filter((c) => SUBMIT_FNS.includes(c.fn))
const GOAL = { goalId: OWN_GOAL_LOAD.state === 'own' ? OWN_GOAL_LOAD.goals[0]!.goalId : '', revision: 3 }

beforeEach(() => {
  st.user = OWNER_ID
  st.calls = []
  st.responses = {}
  st.throwOn = null
  st.rows = null
})

describe('제출 — 영수증 wrapper (목표 없음)', () => {
  it('보인 그대로의 payload(p_presented) · 1..5 선택을 보낸다 · receipt.attemptId === attempt_id 일 때만 기록 링크 값', async () => {
    st.responses.submit_article_practice_receipted = { data: { ...GRADE_CORRECT, receipt: { attemptId: ATTEMPT_CORRECT_ID } }, error: null }
    const r = await submitArticlePractice(CTX, ITEM, { choice: SUBMISSIONS.correct.choice }, undefined, PRESENTED)
    expect(submitCalls()).toEqual([
      { fn: 'submit_article_practice_receipted', args: { p_article_id: ARTICLE.id, p_text_id: TEXT_ID, p_item_id: ITEM, p_choice: 2, p_presented: PRESENTED } },
    ])
    expect(r).toEqual({ ok: true, correct: true, attemptId: ATTEMPT_CORRECT_ID, answerKey: GRADE_CORRECT.answer_key, receipt: { attemptId: ATTEMPT_CORRECT_ID } })
  })
  it('정답 응답의 해설은 번호 없이 그대로 · 번호를 지어내지 않는다', async () => {
    st.responses.submit_article_practice_receipted = { data: { ...GRADE_CORRECT_PARTIAL, receipt: { attemptId: ATTEMPT_CORRECT_ID } }, error: null }
    const r = await submitArticlePractice(CTX, ITEM, { choice: 2 }, undefined, PRESENTED)
    expect(r.ok && r.answerKey).toEqual({ rationale_ko: '둘째 문장이 근거다.' })
  })
  it.each([
    ['다른 id', { attemptId: ATTEMPT_WRONG_ID }],
    ['대문자 id', { attemptId: ATTEMPT_CORRECT_ID.toUpperCase() }],
    ['추가 키', { attemptId: ATTEMPT_CORRECT_ID, extra: 1 }],
    ['없음', undefined],
    ['문자열', ATTEMPT_CORRECT_ID],
  ])('receipt %s → 채점 결과는 그대로, 기록 링크 없음', async (_why, receipt) => {
    st.responses.submit_article_practice_receipted = { data: { ...GRADE_CORRECT, receipt }, error: null }
    const r = await submitArticlePractice(CTX, ITEM, { choice: 2 }, undefined, PRESENTED)
    expect(r.ok).toBe(true)
    expect(r).not.toHaveProperty('receipt')
  })
  it('wrapper 가 없으면(PGRST202 · 실행 전 거부) 기존 4인자 1회 — 기록 링크 · 「기록됨」 없음', async () => {
    st.responses.submit_article_practice = { data: GRADE_WRONG, error: null }
    const r = await submitArticlePractice(CTX, SUBMISSIONS.wrong.itemId, { choice: SUBMISSIONS.wrong.choice }, undefined, PRESENTED)
    expect(submitCalls().map((c) => c.fn)).toEqual(['submit_article_practice_receipted', 'submit_article_practice'])
    expect(submitCalls()[1]!.args).toEqual({ p_article_id: ARTICLE.id, p_text_id: TEXT_ID, p_item_id: ITEM, p_choice: 4 })
    expect(r).toEqual({ ok: true, correct: false, attemptId: ATTEMPT_WRONG_ID, answerKey: GRADE_WRONG.answer_key })
  })
  it('이름 있는 SQL 거부(전체 롤백) → 저장 안 됨 · 기존 경로로 다시 보내지 않는다', async () => {
    st.responses.submit_article_practice_receipted = { data: null, error: { code: 'P0001', message: 'Stale copy' } }
    const r = await submitArticlePractice(CTX, ITEM, { choice: 2 }, undefined, PRESENTED)
    expect(r).toEqual({ ok: false, error: '제출을 처리하지 못해 이 답은 저장되지 않았어요. 다시 제출해 주세요.' })
    expect(submitCalls()).toHaveLength(1)
  })
  it.each([
    ['fetch 실패(빈 code · status 0)', { code: '', message: 'TypeError: fetch failed', status: 0 }],
    ['시간 초과(57014)', { code: '57014', message: 'canceling statement due to statement timeout' }],
    ['「Presentation changed」 가 섞인 전송 문구', { code: '', message: 'fetch failed after Presentation changed', status: 0 }],
  ])('F02 %s → 결과 모름 · 저장 안 됨/성공 어느 쪽도 아님 · 재전송 0', async (_why, error) => {
    st.responses.submit_article_practice_receipted = { data: null, error }
    const r = await submitArticlePractice(CTX, ITEM, { choice: 2 }, undefined, PRESENTED)
    expect(r).toEqual({ ok: false, error: '제출한 답이 저장됐는지 확인하지 못했어요. 같은 답을 바로 다시 보내면 두 번 기록될 수 있어요.', outcomeUnknown: true })
    expect(submitCalls()).toHaveLength(1)
  })
  it('전송 예외(응답 모름)도 다시 보내지 않는다 · 최신 시도를 짐작하지 않는다', async () => {
    st.throwOn = 'submit_article_practice_receipted'
    await expect(submitArticlePractice(CTX, ITEM, { choice: 2 }, undefined, PRESENTED)).rejects.toThrow('network down')
    expect(submitCalls()).toHaveLength(1)
    expect(st.calls.some((c) => c.fn === 'get_article_practice_receipt')).toBe(false)
  })
  it('Presentation changed → 저장 안 됨 · presentationChanged · 재전송 0', async () => {
    st.responses.submit_article_practice_receipted = { data: null, error: { code: 'P0001', message: 'Presentation changed' } }
    const r = await submitArticlePractice(CTX, ITEM, { choice: 2 }, undefined, PRESENTED)
    expect(r).toMatchObject({ ok: false, presentationChanged: true })
    if (!r.ok) expect(r.error).toContain('저장되지 않았어요')
    expect(submitCalls()).toHaveLength(1)
  })
})

describe('F03 — 처음 보인 제시를 그대로 보낸다(새로 읽은 제시로 바꾸지 않는다)', () => {
  const B_PASSAGE = { ...PRESENTED, passage: PRESENTED.passage + ' (revised)' }
  const B_STEM = { ...PRESENTED, stem_ko: '바뀐 물음' }
  const B_ORDER = { ...PRESENTED, choices: [...PRESENTED.choices].reverse() }
  it.each([
    ['지문', B_PASSAGE],
    ['물음', B_STEM],
    ['선택지 순서', B_ORDER],
  ])('A 를 보였는데 지금 제시가 B(%s) → 채점 · 기록 RPC 0 · 다시 열기 · 영수증 · 성공 없음', async (_why, current) => {
    st.rows = ARTICLE_ROWS.map((r) => (r.id === ITEM ? { ...r, payload: current } : r))
    for (const goal of [undefined, GOAL]) {
      st.calls = []
      const r = await submitArticlePractice(CTX, ITEM, { choice: 2 }, goal, PRESENTED)
      expect(r).toEqual({ ok: false, error: '문항이 그 사이 바뀌었어요. 이 답은 저장되지 않았어요. 글을 다시 열어 바뀐 문항으로 풀어 주세요.', presentationChanged: true })
      expect(submitCalls()).toHaveLength(0)
    }
  })
  it('A/A — 같은 제시면 그 **보였던 객체**를 그대로 싣는다(키 순서만 다른 지금 제시와 같다)', async () => {
    const reordered = { choices: PRESENTED.choices, stem_ko: PRESENTED.stem_ko, choice_language: undefined, passage: PRESENTED.passage }
    delete (reordered as Record<string, unknown>).choice_language
    st.rows = ARTICLE_ROWS.map((r) => (r.id === ITEM ? { ...r, payload: reordered } : r))
    st.responses.submit_article_practice_receipted = { data: { ...GRADE_CORRECT, receipt: { attemptId: ATTEMPT_CORRECT_ID } }, error: null }
    const r = await submitArticlePractice(CTX, ITEM, { choice: 2 }, undefined, PRESENTED)
    expect(r).toMatchObject({ ok: true, receipt: { attemptId: ATTEMPT_CORRECT_ID } })
    expect(submitCalls()[0]!.args.p_presented).toEqual(PRESENTED)
  })
  it.each([
    ['정답 키가 섞인 제시', { ...PRESENTED, answer: 2 }],
    ['해설 키', { ...PRESENTED, explanation_ko: 'x' }],
    ['선택지 6개', { ...PRESENTED, choices: ['a', 'b', 'c', 'd', 'e', 'f'] }],
    ['문자열', 'A'],
  ])('보낸 제시가 공개 모양이 아님(%s) → RPC 0 · 다시 열기', async (_why, expected) => {
    const r = await submitArticlePractice(CTX, ITEM, { choice: 2 }, undefined, expected)
    expect(r).toMatchObject({ ok: false, presentationChanged: true })
    expect(submitCalls()).toHaveLength(0)
  })
  it('보였던 제시 없이 부르면(모르는 호출) 영수증 없이 기존 4인자 — 새로 읽은 제시로 영수증을 만들지 않는다', async () => {
    st.responses.submit_article_practice = { data: GRADE_WRONG, error: null }
    const r = await submitArticlePractice(CTX, ITEM, { choice: 4 })
    expect(submitCalls().map((c) => c.fn)).toEqual(['submit_article_practice'])
    expect(r).not.toHaveProperty('receipt')
  })
  it('loader 는 문항마다 공개 제시만 넘긴다(정답 · 해설 없음)', async () => {
    const { loadArticlePractice } = await import('../article-practice-actions')
    const r = await loadArticlePractice(ARTICLE.id)
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.presentations[ITEM]).toEqual(PRESENTED)
    expect(JSON.stringify(r.presentations)).not.toMatch(/answer|explanation|rationale/)
  })
})

describe('제출 — 고른 목표 + 영수증', () => {
  it('목표 영수증 wrapper 7인자 · 같은 응답의 goal · receipt 모두 확인', async () => {
    st.responses.submit_article_practice_with_goal_receipted = { data: { ...GRADE_CORRECT, goal: GOAL, receipt: { attemptId: ATTEMPT_CORRECT_ID } }, error: null }
    const r = await submitArticlePractice(CTX, ITEM, { choice: 2 }, GOAL, PRESENTED)
    expect(submitCalls()).toEqual([
      { fn: 'submit_article_practice_with_goal_receipted', args: { p_article_id: ARTICLE.id, p_text_id: TEXT_ID, p_item_id: ITEM, p_choice: 2, p_goal_id: GOAL.goalId, p_goal_revision: 3, p_presented: PRESENTED } },
    ])
    expect(r).toMatchObject({ ok: true, attemptId: ATTEMPT_CORRECT_ID, receipt: { attemptId: ATTEMPT_CORRECT_ID }, goalBinding: { state: 'confirmed', goal: GOAL } })
  })
  it('목표 영수증 wrapper 만 없으면 같은 목표 wrapper(영수증 없이) — 묶지 않은 제출은 없다', async () => {
    st.responses.submit_article_practice_with_goal = { data: { ...GRADE_WRONG, goal: GOAL }, error: null }
    const r = await submitArticlePractice(CTX, ITEM, { choice: 4 }, GOAL, PRESENTED)
    expect(submitCalls().map((c) => c.fn)).toEqual(['submit_article_practice_with_goal_receipted', 'submit_article_practice_with_goal'])
    expect(r).toMatchObject({ ok: true, goalBinding: { state: 'confirmed' } })
    expect(r).not.toHaveProperty('receipt')
  })
  it('둘 다 없으면 「설치 전」 · 쓰기 0 · 기존 4인자(묶지 않음)로 가지 않는다', async () => {
    const r = await submitArticlePractice(CTX, ITEM, { choice: 2 }, GOAL, PRESENTED)
    expect(r).toMatchObject({ ok: false, goalRejected: 'not_installed' })
    expect(submitCalls().map((c) => c.fn)).toEqual(['submit_article_practice_with_goal_receipted', 'submit_article_practice_with_goal'])
  })
  it('같은 시도: goal 과 receipt 가 같은 attempt 를 가리킬 때만 둘 다 말한다(receipt 가 다른 시도면 링크 없음)', async () => {
    st.responses.submit_article_practice_with_goal_receipted = { data: { ...GRADE_CORRECT, goal: GOAL, receipt: { attemptId: ATTEMPT_WRONG_ID } }, error: null }
    const r = await submitArticlePractice(CTX, ITEM, { choice: 2 }, GOAL, PRESENTED)
    expect(r).toMatchObject({ ok: true, goalBinding: { state: 'confirmed' } })
    expect(r).not.toHaveProperty('receipt')
  })
  it('목표 거부(stale)는 그대로 · Presentation changed 는 문항 다시 열기', async () => {
    st.responses.submit_article_practice_with_goal_receipted = { data: null, error: { code: 'P0001', message: 'Goal revision stale' } }
    expect(await submitArticlePractice(CTX, ITEM, { choice: 2 }, GOAL, PRESENTED)).toMatchObject({ ok: false, goalRejected: 'stale' })
    st.calls = []
    st.responses.submit_article_practice_with_goal_receipted = { data: null, error: { code: 'P0001', message: 'Presentation changed' } }
    expect(await submitArticlePractice(CTX, ITEM, { choice: 2 }, GOAL, PRESENTED)).toMatchObject({ ok: false, presentationChanged: true })
    expect(submitCalls()).toHaveLength(1)
  })
})

// ── 읽기 ──────────────────────────────────────────────────────────
const READY_CORRECT = {
  schema: 'vocaflow.article-practice-receipt/1',
  state: 'ready',
  attemptId: ATTEMPT_CORRECT_ID,
  capturedAt: '2026-11-02T05:00:00.000Z',
  itemType: 'topic',
  articleId: ARTICLE.id,
  presentation: PRESENTED,
  submittedChoiceIndex: SUBMISSIONS.correct.choice - 1,
  correct: true,
  returned: { ...GRADE_CORRECT.answer_key },
  feedbackRevisionId: '00000000-0000-4000-8000-00000000ab01',
  currentFeedbackChanged: false,
}
const READY_WRONG = {
  ...READY_CORRECT,
  attemptId: ATTEMPT_WRONG_ID,
  submittedChoiceIndex: SUBMISSIONS.wrong.choice - 1,
  correct: false,
  returned: { answerIndex: GRADE_WRONG.answer_key.answer - 1, explanation_ko: GRADE_WRONG.answer_key.explanation_ko, explanation_writer: GRADE_WRONG.answer_key.explanation_writer, rationale_ko: GRADE_WRONG.answer_key.rationale_ko },
  currentFeedbackChanged: true,
}
const readAs = (id: string, data: unknown) => {
  st.responses.get_article_practice_receipt = { data, error: null }
  return readArticlePracticeReceipt(id)
}

describe('읽기 — get_article_practice_receipt 하나 · 쓰기 0', () => {
  it('ready(정답): 해설은 있고 정답 번호는 없다 · 0-based 그대로', async () => {
    const v = await readAs(ATTEMPT_CORRECT_ID, READY_CORRECT)
    expect(v).toEqual(READY_CORRECT)
    expect(st.calls).toEqual([{ fn: 'get_article_practice_receipt', args: { p_attempt_id: ATTEMPT_CORRECT_ID } }])
  })
  it('ready(오답): answerIndex 1 → 화면 ② · 고른 3 → ④ (표시에서만 +1)', async () => {
    const v = await readAs(ATTEMPT_WRONG_ID, READY_WRONG)
    expect(v.state).toBe('ready')
    if (v.state !== 'ready') return
    expect(v.returned.answerIndex).toBe(1)
    expect(choiceLabel(v.returned.answerIndex!)).toBe('②')
    expect(choiceLabel(v.submittedChoiceIndex)).toBe('④')
  })
  it.each([
    ['legacy_summary', { state: 'legacy_summary', attemptId: ATTEMPT_CORRECT_ID, correct: true, respondedAt: '2026-10-30T00:00:00Z' }],
    ['withheld', { state: 'withheld', attemptId: ATTEMPT_CORRECT_ID }],
    ['not_found', { state: 'not_found' }],
    ['signed_out', { state: 'signed_out' }],
    ['invalid', { state: 'invalid' }],
  ])('%s 그대로', async (state, data) => {
    expect((await readAs(ATTEMPT_CORRECT_ID, data)).state).toBe(state)
  })
  it.each([
    ['다른 attemptId', { ...READY_CORRECT, attemptId: ATTEMPT_WRONG_ID }],
    ['schema 다름', { ...READY_CORRECT, schema: 'x/2' }],
    ['1-based 로 온 선택(5)', { ...READY_CORRECT, submittedChoiceIndex: 5 }],
    ['선택지 수를 넘는 answerIndex', { ...READY_CORRECT, returned: { answerIndex: 4 }, presentation: { ...PRESENTED, choices: ['a', 'b'] }, submittedChoiceIndex: 0 }],
    ['알 수 없는 키', { ...READY_CORRECT, answer: 2 }],
    ['returned 에 다른 키', { ...READY_CORRECT, returned: { answer: 2 } }],
    ['null 로 채운 해설', { ...READY_CORRECT, returned: { explanation_ko: null } }],
    ['legacy 에 내용', { state: 'legacy_summary', attemptId: ATTEMPT_CORRECT_ID, correct: true, respondedAt: '2026-10-30T00:00:00Z', presentation: PRESENTED }],
    ['알 수 없는 상태', { state: 'unavailable' }],
    ['배열', []],
    ['null', null],
  ])('%s → unavailable(지어내지 않는다)', async (_why, data) => {
    expect(await readAs(ATTEMPT_CORRECT_ID, data)).toEqual({ state: 'unavailable', reason: 'error' })
  })
  it('함수 없음 → unavailable(not_installed) · RPC 오류 · 예외 → unavailable(error)', async () => {
    expect(await readArticlePracticeReceipt(ATTEMPT_CORRECT_ID)).toEqual({ state: 'unavailable', reason: 'not_installed' })
    st.responses.get_article_practice_receipt = { data: null, error: { code: '500', message: 'x' } }
    expect(await readArticlePracticeReceipt(ATTEMPT_CORRECT_ID)).toEqual({ state: 'unavailable', reason: 'error' })
    st.throwOn = 'get_article_practice_receipt'
    expect(await readArticlePracticeReceipt(ATTEMPT_CORRECT_ID)).toEqual({ state: 'unavailable', reason: 'error' })
  })
  it.each(['', 'latest', 'not-a-uuid', 42, null])('잘못된 id %j → invalid · RPC 0', async (id) => {
    expect(await readArticlePracticeReceipt(id)).toEqual({ state: 'invalid' })
    expect(st.calls).toHaveLength(0)
  })
  it('같은 기록을 여러 번 읽어도 읽기 RPC 만 · 채점 · 제출 0', async () => {
    for (let i = 0; i < 3; i++) await readAs(ATTEMPT_CORRECT_ID, READY_CORRECT)
    expect(st.calls.map((c) => c.fn)).toEqual(['get_article_practice_receipt', 'get_article_practice_receipt', 'get_article_practice_receipt'])
    expect(submitCalls()).toHaveLength(0)
  })
  it('parseReceipt 는 요청 id 와 대소문자만 다른 행을 같은 행으로 본다(uuid 표기)', () => {
    expect(parseReceipt({ state: 'withheld', attemptId: ATTEMPT_CORRECT_ID.toUpperCase() }, ATTEMPT_CORRECT_ID).state).toBe('withheld')
  })
})

describe('F04 — 기록은 읽은 서버 신원과 브라우저 신원이 같다고 확인된 동안만', () => {
  for (const [why, known] of [['확인 전(checking)', 'checking'], ['다른 계정(B)', 'user-b'], ['로그아웃', null]] as const) {
    it(`ready · ${why} → 문항 · 답 · 해설 · 링크 없음, 중립 안내`, async () => {
      st.responses.get_article_practice_receipt = { data: READY_WRONG, error: null }
      const html = await renderPage(ATTEMPT_WRONG_ID, known)
      expect(html).toContain('data-testid="receipt-viewer-hidden"')
      expect(html).not.toContain('이웃과 나누는 텃밭의 역할')
      expect(html).not.toContain(GRADE_WRONG.answer_key.explanation_ko)
      expect(html).not.toContain('receipt-practice-again')
      expect(html).not.toContain(OWNER_ID)
    })
    it(`legacy · ${why} → 정오 · 시각 없음`, async () => {
      st.responses.get_article_practice_receipt = { data: { state: 'legacy_summary', attemptId: ATTEMPT_CORRECT_ID, correct: true, respondedAt: '2026-10-30T00:00:00Z' }, error: null }
      const html = await renderPage(ATTEMPT_CORRECT_ID, known)
      expect(html).not.toContain('data-testid="receipt-legacy"')
      expect(html).toContain('data-testid="receipt-viewer-hidden"')
    })
  }
  it('서버가 확인한 사용자가 없으면(세션 없음) RPC 없이 signed_out', async () => {
    st.user = null
    const html = await renderPage(ATTEMPT_CORRECT_ID, null)
    expect(html).toContain('data-testid="receipt-signed-out"')
    expect(st.calls.some((c) => c.fn === 'get_article_practice_receipt')).toBe(false)
  })
})

describe('실제 page — /practice/receipt/[attemptId]', () => {
  const render = async (id: string) => renderPage(id)
  it('ready(오답): 그때 문항 · 내가 고른 ④ · 알려 준 정답 ② · 해설 · 「고쳐졌어요」 · 지난 안내 연습 표시', async () => {
    st.responses.get_article_practice_receipt = { data: READY_WRONG, error: null }
    const html = await render(ATTEMPT_WRONG_ID)
    expect(html).toContain('지난 안내 연습 기록')
    expect(html).toContain('data-receipt-state="ready"')
    expect(html).toContain('이웃과 나누는 텃밭의 역할')
    expect(html).toMatch(/data-index="3" data-mine="true"/)
    expect(html).toMatch(/data-index="1"[^>]*data-answer="true"/)
    expect(html).toContain(GRADE_WRONG.answer_key.explanation_ko)
    expect(html).toContain('data-testid="receipt-current-changed"')
    expect(html).not.toMatch(/실력이 (늘|올)|이해했/)
  })
  it('ready(정답): 정답 번호 표시 없음 · 해설은 보인다', async () => {
    st.responses.get_article_practice_receipt = { data: READY_CORRECT, error: null }
    const html = await render(ATTEMPT_CORRECT_ID)
    expect(html).not.toContain('data-answer="true"')
    expect(html).not.toContain('그때 알려 준 정답')
    expect(html).toContain(GRADE_CORRECT.answer_key.rationale_ko)
  })
  it.each([
    ['legacy_summary', { state: 'legacy_summary', attemptId: ATTEMPT_CORRECT_ID, correct: false, respondedAt: '2026-10-30T00:00:00Z' }, 'receipt-legacy'],
    ['withheld', { state: 'withheld', attemptId: ATTEMPT_CORRECT_ID }, 'receipt-withheld'],
    ['not_found', { state: 'not_found' }, 'receipt-not-found'],
    ['signed_out', { state: 'signed_out' }, 'receipt-signed-out'],
    ['invalid', { state: 'invalid' }, 'receipt-invalid'],
  ])('%s 화면 · 내용 없음', async (_s, data, testId) => {
    st.responses.get_article_practice_receipt = { data, error: null }
    const html = await render(ATTEMPT_CORRECT_ID)
    expect(html).toContain(`data-testid="${testId}"`)
    expect(html).not.toContain('이웃과 나누는 텃밭의 역할')
  })
  it('unavailable(error): 「없다」 가 아님 · 다시 불러오기(같은 주소, 읽기만)', async () => {
    st.responses.get_article_practice_receipt = { data: null, error: { code: '500', message: 'x' } }
    const html = await render(ATTEMPT_CORRECT_ID)
    expect(html).toContain('기록이 없다는 뜻은 아니에요')
    expect(html).toContain(`href="/practice/receipt/${ATTEMPT_CORRECT_ID}"`)
  })
  it('unavailable(not_installed): 준비 중 · 다시 불러오기 없음', async () => {
    const html = await render(ATTEMPT_CORRECT_ID)
    expect(html).toContain('아직 준비 중')
    expect(html).not.toContain('data-testid="receipt-retry"')
  })
})

const CSS = process.env.RECEIPT_CSS
const SHOTS = process.env.RECEIPT_SHOTS

describe.skipIf(!CSS)('PC 1280 · 1440 — 기록 화면(실제 page · 실제 앱 CSS)', () => {
  const cases = [
    { name: 'ready-wrong', id: ATTEMPT_WRONG_ID, data: READY_WRONG as unknown },
    { name: 'legacy', id: ATTEMPT_CORRECT_ID, data: { state: 'legacy_summary', attemptId: ATTEMPT_CORRECT_ID, correct: true, respondedAt: '2026-10-30T00:00:00Z' } as unknown },
    { name: 'unavailable', id: ATTEMPT_CORRECT_ID, data: null as unknown },
  ]
  for (const width of [1280, 1440]) {
    for (const c of cases) {
      it(`${width} · ${c.name}: Tab 초점 · 44px · 넘침 0`, async () => {
        st.responses.get_article_practice_receipt = c.data === null ? { data: null, error: { code: '500', message: 'x' } } : { data: c.data, error: null }
        const body = await renderPage(c.id)
        const req = createRequire(path.resolve(process.cwd(), 'package.json'))
        const { chromium } = req('@playwright/test') as typeof import('@playwright/test')
        const browser = await chromium.launch()
        const page = await browser.newPage({ viewport: { width, height: 900 } })
        const errors: string[] = []
        page.on('pageerror', (e) => errors.push(String(e)))
        await page.setContent(`<!doctype html><html lang="ko"><head><meta charset="utf-8"><style>${fs.readFileSync(CSS!, 'utf8')}</style></head><body>${body}</body></html>`)
        const seen: { text: string; h: number; ring: boolean }[] = []
        const links = await page.locator('a').count()
        for (let i = 0; i < links; i++) {
          await page.keyboard.press('Tab')
          seen.push(await page.evaluate(() => {
            const a = document.activeElement as HTMLElement
            const cs = getComputedStyle(a)
            return { text: a.textContent?.trim() ?? '', h: a.getBoundingClientRect().height, ring: a.matches(':focus-visible') && (cs.boxShadow !== 'none' || cs.outlineStyle !== 'none') }
          }))
          if (SHOTS && i === links - 1) {
            fs.mkdirSync(SHOTS, { recursive: true })
            await page.screenshot({ path: path.join(SHOTS, `pc${width}-receipt-${c.name}.png`), fullPage: true })
          }
        }
        const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
        if (SHOTS) {
          const file = path.join(SHOTS, 'pc-measurements.json')
          const prev = fs.existsSync(file) ? (JSON.parse(fs.readFileSync(file, 'utf8')) as unknown[]) : []
          fs.writeFileSync(file, JSON.stringify([...prev, { width, case: c.name, focus: seen, overflowX: over, pageErrors: errors.length }], null, 2))
        }
        await browser.close()
        expect(seen.length).toBeGreaterThanOrEqual(1)
        for (const s of seen) {
          expect(s.h).toBeGreaterThanOrEqual(44)
          expect(s.ring).toBe(true)
        }
        expect(over).toBeLessThanOrEqual(0)
        expect(errors).toEqual([])
      }, 60_000)
    }
  }
})
