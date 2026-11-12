// apps/web/src/lib/learner/__tests__/practice-reassessment.test.ts
// R0 VG-L2-A3 — 기준선 선택 · 처음 보는 글 확인 · 문항별 첫 응답 · 불확실성 규칙 · 서버 읽기(쓰기 0 · 기사 아닌 id 제외).
import { describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

import { buildPracticeReassessment, REASSESSMENT_MIN_ITEMS, type ReassessmentAttempt } from '../practice-reassessment'
import { readPracticeReassessment } from '../practice-reassessment.server'

let seq = 0
function at(articleId: string, itemId: string, isCorrect: boolean, minute: number): ReassessmentAttempt {
  seq += 1
  return { id: `00000000-0000-4000-8000-${String(seq).padStart(12, '0')}`, articleId, itemId, isCorrect, respondedAt: `2026-11-12T00:${String(minute).padStart(2, '0')}:00Z` }
}

describe('buildPracticeReassessment', () => {
  it('서로 다른 글이 2개 미만이면 null', () => {
    expect(buildPracticeReassessment([])).toBeNull()
    expect(buildPracticeReassessment([at('A', 'i1', true, 1), at('A', 'i2', false, 2)])).toBeNull()
  })

  it('기준선 = 첫 응답이 가장 이른 글 · 비교 = 가장 최근의 다른 글(입력 순서 무관)', () => {
    const rows = [at('C', 'c1', true, 30), at('B', 'b1', true, 20), at('A', 'a1', false, 5), at('A', 'a2', true, 40)]
    const r = buildPracticeReassessment(rows, new Map([['A', '글 A'], ['C', '글 C']]))!
    expect(r.baseline.articleId).toBe('A')
    expect(r.baseline.title).toBe('글 A')
    // A 가 마지막 응답이지만 기준선이라 제외 → 그 앞의 다른 글 C
    expect(r.latest.articleId).toBe('C')
    expect(r.latest.articleId).not.toBe(r.baseline.articleId)
    expect(r.unseen).toBe(true)
  })

  it('같은 문항 다시 풀기는 세지 않는다(문항마다 첫 응답만)', () => {
    const rows = [at('A', 'a1', false, 1), at('A', 'a1', true, 2), at('A', 'a2', true, 3), at('B', 'b1', true, 4)]
    const r = buildPracticeReassessment(rows)!
    expect(r.baseline).toMatchObject({ correct: 1, total: 2 })
    expect(r.latest).toMatchObject({ correct: 1, total: 1, title: null })
  })

  it('한쪽이라도 최소 문항 미만이면 근거 부족, 아니면 한 번의 비교', () => {
    const many = (a: string, base: number) => Array.from({ length: REASSESSMENT_MIN_ITEMS }, (_, k) => at(a, a + k, k % 2 === 0, base + k))
    const small = buildPracticeReassessment([...many('A', 0), at('B', 'b1', true, 20)])!
    expect(small.uncertainty).toEqual({ kind: 'insufficient', minItems: REASSESSMENT_MIN_ITEMS, smallestTotal: 1 })
    const enough = buildPracticeReassessment([...many('A', 0), ...many('B', 20)])!
    expect(enough.uncertainty).toEqual({ kind: 'single_comparison' })
  })

  it('시각이 잘못된 행은 버린다', () => {
    const bad = { ...at('B', 'b1', true, 9), respondedAt: 'nope' }
    expect(buildPracticeReassessment([at('A', 'a1', true, 1), bad])).toBeNull()
  })
})

function client(opts: { user?: string | null; attempts?: unknown; articles?: unknown; error?: boolean }) {
  const calls: string[] = []
  return {
    calls,
    auth: { getUser: async () => ({ data: { user: opts.user ? { id: opts.user } : null }, error: null }) },
    from(table: string) {
      calls.push('from:' + table)
      const q: Record<string, unknown> = {}
      for (const m of ['select', 'eq', 'not', 'order', 'limit', 'in']) q[m] = (...a: unknown[]) => (calls.push(m + ':' + JSON.stringify(a)), q)
      for (const m of ['insert', 'update', 'upsert', 'delete']) q[m] = () => (calls.push('WRITE:' + m), q)
      const res = table === 'csat_item_attempts' ? { data: opts.attempts, error: opts.error ? { message: 'x' } : null } : { data: opts.articles, error: null }
      q.then = (ok: (v: unknown) => unknown) => Promise.resolve(res).then(ok)
      return q
    },
  }
}

describe('readPracticeReassessment', () => {
  const row = (id: string, text: string, item: string, ok: boolean, m: number) => ({
    id, text_id: text, dcp_item_id: item, is_correct: ok, responded_at: `2026-11-12T01:${String(m).padStart(2, '0')}:00Z`,
  })

  it('로그인 없으면 signed_out · 오류면 unavailable', async () => {
    expect(await readPracticeReassessment(client({ user: null }) as never)).toEqual({ state: 'signed_out' })
    expect((await readPracticeReassessment(client({ user: 'u', error: true }) as never)).state).toBe('unavailable')
  })

  it('본인 · practice 응답만 읽고, 기사로 확인된 id 만 비교한다(쓰기 0)', async () => {
    const c = client({
      user: 'u1',
      attempts: [row('1', 'ART1', 'i1', true, 1), row('2', 'DCP-REF', 'd1', true, 2), row('3', 'ART2', 'i2', false, 3)],
      articles: [{ id: 'ART1', title: 'First' }, { id: 'ART2', title: 'Second' }],
    })
    const r = await readPracticeReassessment(c as never)
    expect(r.state).toBe('ok')
    if (r.state !== 'ok') return
    expect(r.comparison?.baseline).toMatchObject({ articleId: 'ART1', title: 'First', correct: 1, total: 1 })
    expect(r.comparison?.latest).toMatchObject({ articleId: 'ART2', title: 'Second', correct: 0, total: 1 })
    expect(c.calls).toContain('eq:["user_id","u1"]')
    expect(c.calls).toContain('eq:["item_role","practice"]')
    expect(c.calls.some((x) => x.startsWith('WRITE'))).toBe(false)
  })

  it('글 1편이면 기사 조회 없이 comparison=null', async () => {
    const c = client({ user: 'u1', attempts: [row('1', 'ART1', 'i1', true, 1)] })
    expect(await readPracticeReassessment(c as never)).toEqual({ state: 'ok', viewerId: 'u1', comparison: null })
    expect(c.calls).not.toContain('from:library_articles')
  })
})
