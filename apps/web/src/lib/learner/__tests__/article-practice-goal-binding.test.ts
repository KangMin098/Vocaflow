// apps/web/src/lib/learner/__tests__/article-practice-goal-binding.test.ts
// @vitest-environment node
// T-0503 Core 1 — 서버 action 경계: 학습자가 고른 목표 판이 있을 때만 검토된 wrapper submit_article_practice_with_goal 을 부르고,
//   없으면 기존 4인자 submit_article_practice 그대로다. 미설치 · 목표 거부 · 모양 틀림은 묶지 않은 제출로 바꿔 보내지 않는다(자동 재시도 0).
//   돌려준 goal 이 같은 영수증에서 보낸 그 판과 같을 때만 「묶임 확인」.
// 실제 submitArticlePractice 를 부른다. 대역: Supabase 서버 클라이언트(합성 응답 · rpc 호출 기록) · server-only. 공유 DB 적용 · 실제 Auth 0.
import { beforeEach, describe, expect, it, vi } from 'vitest'

const ART = '267ef969-2a3a-4dc9-b6b7-a85246df543f'
const ITEM = 'b69f287f-7d20-4770-8b88-8dfe0050ad0f'
const BODY = 'Lincoln spent summers at a quiet cottage.'
const G1 = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1'
const ROW = { id: ITEM, type: 'title', paragraph_idx: 0, payload: { passage: 'P', stem_ko: 'S', choices: ['a', 'b', 'c', 'd', 'e'] } }
const GRADE = { correct: false, attempt_id: '99999999-9999-4999-8999-999999999999', answer_key: { answer: 3, explanation_ko: 'E' } }

const st = vi.hoisted(() => ({
  user: 'user-me' as string | null,
  rpcCalls: [] as Array<{ fn: string; args: Record<string, unknown> }>,
  submit: { data: null as unknown, error: null as unknown },
  withGoal: { data: null as unknown, error: null as unknown },
}))

vi.mock('server-only', () => ({}))
vi.mock('@/lib/supabase/server', () => ({
  createClient: async () => ({
    auth: { getUser: async () => ({ data: { user: st.user ? { id: st.user } : null }, error: null }) },
    from: (t: string) => {
      const q: Record<string, unknown> = {}
      for (const m of ['select', 'eq', 'order', 'limit', 'in']) q[m] = () => q
      q.maybeSingle = async () => ({
        data: t === 'user_profiles' ? { status: 'active' } : t === 'texts' ? { id: 'text-1' } : t === 'library_articles' ? { content: BODY } : null,
        error: null,
      })
      // 마커 조회는 order → limit(행 배열) — maybeSingle 과 같은 답을 배열로(article-text-duplicates.test.ts)
      q.limit = async () => ({ data: t === 'texts' ? [{ id: 'text-1' }] : [], error: null })
      return q
    },
    rpc: async (fn: string, args: Record<string, unknown>) => {
      st.rpcCalls.push({ fn, args })
      if (fn === 'get_chapter_content') return { data: BODY, error: null }
      if (fn === 'article_practice_items') return { data: [ROW], error: null }
      // Core 1 세계: 영수증 wrapper(Core 2 제안)는 아직 없다 — 실행 전 거부(PGRST202), 쓰기 없음
      if (fn === 'submit_article_practice_receipted' || fn === 'submit_article_practice_with_goal_receipted') return { data: null, error: { code: 'PGRST202', message: `Could not find the function public.${fn}` } }
      if (fn === 'submit_article_practice') return st.submit
      if (fn === 'submit_article_practice_with_goal') return st.withGoal
      return { data: null, error: { message: 'unexpected rpc' } }
    },
  }),
}))

const bridgeProps = vi.hoisted(() => ({ last: null as null | Record<string, unknown> }))
vi.mock('@/components/practice/ArticlePracticeBridge', () => ({
  ArticlePracticeBridge: (p: Record<string, unknown>) => {
    bridgeProps.last = p
    return null
  },
}))

import { renderToString } from 'react-dom/server'
import ArticlePracticePage from '@/app/(main)/practice/article/[articleId]/page'
import { submitArticlePractice } from '../article-practice-actions'

const CTX = { articleId: ART, textId: 'text-1', ownerId: 'user-me' }
const writes = () => st.rpcCalls.filter((c) => c.fn === 'submit_article_practice' || c.fn === 'submit_article_practice_with_goal')

beforeEach(() => {
  st.user = 'user-me'
  st.rpcCalls = []
  st.submit = { data: GRADE, error: null }
  st.withGoal = { data: { ...GRADE, goal: { goalId: G1, revision: 2 } }, error: null }
})

describe('목표 없이 — 기존 4인자 제출 그대로', () => {
  it.each([[undefined], [null]])('goal=%j → submit_article_practice 4인자 · with_goal 0', async (goal) => {
    const r = await submitArticlePractice(CTX, ITEM, { choice: 2 }, goal)
    expect(r).toEqual({ ok: true, correct: false, attemptId: GRADE.attempt_id, answerKey: GRADE.answer_key })
    expect(writes()).toEqual([{ fn: 'submit_article_practice', args: { p_article_id: ART, p_text_id: 'text-1', p_item_id: ITEM, p_choice: 2 } }])
  })
  it('보였던 제시를 넘기면 영수증 wrapper 확인 1회(없음) 뒤 기존 4인자 — 영수증 없음', async () => {
    const r = await submitArticlePractice(CTX, ITEM, { choice: 2 }, undefined, ROW.payload)
    expect(st.rpcCalls.map((c) => c.fn).filter((f) => f.startsWith('submit_'))).toEqual(['submit_article_practice_receipted', 'submit_article_practice'])
    expect(r).not.toHaveProperty('receipt')
  })
  it('3인자 호출(기존 화면)도 같다', async () => {
    await submitArticlePractice(CTX, ITEM, { choice: 4 })
    expect(writes().map((w) => w.fn)).toEqual(['submit_article_practice'])
  })
})

describe('고른 목표 — 검토된 wrapper 하나만', () => {
  it('정확한 6인자 · 같은 영수증의 goal 이 같으면 묶임 확인', async () => {
    const r = await submitArticlePractice(CTX, ITEM, { choice: 2 }, { goalId: G1, revision: 2 })
    expect(writes()).toEqual([{ fn: 'submit_article_practice_with_goal', args: { p_article_id: ART, p_text_id: 'text-1', p_item_id: ITEM, p_choice: 2, p_goal_id: G1, p_goal_revision: 2 } }])
    expect(r).toEqual({ ok: true, correct: false, attemptId: GRADE.attempt_id, answerKey: GRADE.answer_key, goalBinding: { state: 'confirmed', goal: { goalId: G1, revision: 2 } } })
  })
  it.each([
    ['다른 판', { goalId: G1, revision: 3 }],
    ['다른 목표', { goalId: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbb2', revision: 2 }],
    ['문자열 판', { goalId: G1, revision: '2' }],
    ['추가 키', { goalId: G1, revision: 2, ownerId: 'user-me' }],
    ['없음', undefined],
  ])('돌려준 goal 이 %s → 채점 결과는 그대로, 묶임은 unconfirmed', async (_why, goal) => {
    st.withGoal = { data: { ...GRADE, goal }, error: null }
    const r = await submitArticlePractice(CTX, ITEM, { choice: 2 }, { goalId: G1, revision: 2 })
    expect(r.ok).toBe(true)
    expect(r).toMatchObject({ goalBinding: { state: 'unconfirmed' } })
    expect(writes()).toHaveLength(1)
  })
  it('영수증(attempt_id)이 없으면 성공이 아니고 묶임도 말하지 않는다', async () => {
    st.withGoal = { data: { correct: true, goal: { goalId: G1, revision: 2 } }, error: null }
    const r = await submitArticlePractice(CTX, ITEM, { choice: 2 }, { goalId: G1, revision: 2 })
    expect(r.ok).toBe(false)
    expect(r).not.toHaveProperty('goalBinding')
  })
})

describe('미설치 · 목표 거부 — 묶지 않은 제출로 바꾸지 않는다(쓰기 1회 · 재시도 0)', () => {
  it.each([
    ['PGRST202', { code: 'PGRST202', message: 'Could not find the function public.submit_article_practice_with_goal' }, 'not_installed'],
    ['42883', { code: '42883', message: 'function does not exist' }, 'not_installed'],
    ['stale', { code: 'P0001', message: 'Goal revision stale' }, 'stale'],
    ['paused', { code: 'P0001', message: 'Goal not active' }, 'paused'],
    ['foreign/absent', { code: 'P0001', message: 'Goal not available' }, 'unavailable'],
  ] as const)('%s → goalRejected · 「저장되지 않았어요」', async (_why, error, rejected) => {
    st.withGoal = { data: null, error }
    const r = await submitArticlePractice(CTX, ITEM, { choice: 2 }, { goalId: G1, revision: 2 })
    expect(r).toMatchObject({ ok: false, goalRejected: rejected })
    if (!r.ok) expect(r.error).toContain('저장되지 않았어요')
    expect(writes().map((w) => w.fn)).toEqual(['submit_article_practice_with_goal'])
  })
  it.each(['Grade receipt invalid', 'Bad request', 'Item not available'])('wrapper 의 다른 오류(%s · 전체 롤백) → 영어 원문 대신 「저장되지 않았어요」 · 다시 고르기 · 재시도 없음', async (message) => {
    st.withGoal = { data: null, error: { code: 'P0001', message } }
    const r = await submitArticlePractice(CTX, ITEM, { choice: 2 }, { goalId: G1, revision: 2 })
    expect(r).toMatchObject({ ok: false, goalRejected: 'unavailable' })
    if (!r.ok) {
      expect(r.error).toContain('저장되지 않았어요')
      expect(r.error).not.toContain(message)
    }
    expect(writes()).toHaveLength(1)
  })
})

describe('F02 — 전송 실패 · 모르는 오류는 「저장 안 됨」 이 아니라 결과 모름', () => {
  it.each([
    ['fetch 실패(빈 code · status 0)', { code: '', message: 'TypeError: fetch failed', status: 0 }],
    ['중단(AbortError)', { code: '', message: 'AbortError: The operation was aborted', status: 0 }],
    ['시간 초과(57014)', { code: '57014', message: 'canceling statement due to statement timeout' }],
    ['모르는 이름', { code: 'P0001', message: 'Item not current' }],
    ['이름이 섞인 전송 문구', { code: '', message: 'fetch failed: Goal revision stale', status: 0 }],
  ])('%s → outcomeUnknown · 목표 거부 아님 · 다른 경로 · 재시도 0', async (_why, error) => {
    st.withGoal = { data: null, error }
    const r = await submitArticlePractice(CTX, ITEM, { choice: 2 }, { goalId: G1, revision: 2 })
    expect(r).toEqual({ ok: false, error: '제출한 답이 저장됐는지 확인하지 못했어요. 같은 답을 바로 다시 보내면 두 번 기록될 수 있어요.', outcomeUnknown: true })
    expect(r).not.toHaveProperty('goalRejected')
    expect(writes()).toHaveLength(1)
  })
})

describe('모양 · 계정 경계 — RPC 전에 거부', () => {
  it.each([
    ['대문자 uuid', { goalId: G1.toUpperCase(), revision: 2 }],
    ['문자열 판', { goalId: G1, revision: '2' }],
    ['0 판', { goalId: G1, revision: 0 }],
    ['소수 판', { goalId: G1, revision: 1.5 }],
    ['추가 키', { goalId: G1, revision: 2, latest: true }],
    ['빈 객체', {}],
    ['문자열', 'latest'],
  ])('%s → invalid · 쓰기 0', async (_why, goal) => {
    const r = await submitArticlePractice(CTX, ITEM, { choice: 2 }, goal)
    expect(r).toMatchObject({ ok: false, goalRejected: 'invalid' })
    expect(writes()).toHaveLength(0)
  })
  it('계정이 바뀌었으면 목표가 있어도 RPC 0', async () => {
    st.user = 'user-other'
    const r = await submitArticlePractice(CTX, ITEM, { choice: 2 }, { goalId: G1, revision: 2 })
    expect(r).toEqual({ ok: false, error: '로그인 상태가 바뀌었어요. 글을 다시 열어 주세요.' })
    expect(writes()).toHaveLength(0)
  })
  it('지금 이 글의 문항이 아니면 목표가 있어도 RPC 0(기존 검사 유지)', async () => {
    const r = await submitArticlePractice(CTX, 'b69f287f-7d20-4770-8b88-000000000000', { choice: 2 }, { goalId: G1, revision: 2 })
    expect(r).toEqual({ ok: false, error: '이 문항은 지금 이 글의 연습이 아니에요.' })
    expect(writes()).toHaveLength(0)
  })
  it('선택값이 1~5 가 아니면 목표가 있어도 RPC 0(기존 검사 유지)', async () => {
    const r = await submitArticlePractice(CTX, ITEM, { choice: 9 }, { goalId: G1, revision: 2 })
    expect(r.ok).toBe(false)
    expect(writes()).toHaveLength(0)
  })
})

describe('실제 page — 서버가 읽은 이 계정의 목표를 Bridge 에 넘긴다', () => {
  it('목표 조회가 실패하면 unavailable 로(「없음」 이 아님) · 다시 불러오기 액션 · 연습은 그대로', async () => {
    bridgeProps.last = null
    renderToString(await ArticlePracticePage({ params: { articleId: ART } }))
    expect(bridgeProps.last).not.toBeNull()
    expect(bridgeProps.last!.goals).toEqual({ state: 'unavailable' })
    expect(typeof bridgeProps.last!.reloadGoals).toBe('function')
    expect(bridgeProps.last!.ownerId).toBe('user-me')
    expect(writes()).toHaveLength(0)
  })
  it('연습을 열 수 없으면 목표를 읽지 않는다', async () => {
    st.user = null
    bridgeProps.last = null
    renderToString(await ArticlePracticePage({ params: { articleId: ART } }))
    expect(bridgeProps.last).toBeNull()
    expect(st.rpcCalls.some((c) => c.fn.startsWith('reading_goal'))).toBe(false)
  })
})
