// apps/web/src/lib/scriptquiz/__tests__/quiz-session-text-read.test.ts
// T-0420 — texts 를 읽지 못하면 도서 챕터인지 모른다. text 귀속으로 추측하지 않고 실패로 올린다.
//   실제 fetchQuizSession 을 부른다 — Supabase 클라이언트만 대역(표마다 결과 통제).
import { describe, expect, it } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@vocaflow/types'

import { fetchQuizSession } from '../questions'

type Res = { data: unknown; error: unknown }
const Q = [{ id: 'q1', type: 'mc', question: 'Q?', question_ko: null, options: [{ id: 'a', text: 'A' }] }]
function client(texts: Res, questions: Res = { data: Q, error: null }) {
  return {
    from(table: string) {
      const res = table === 'texts' ? texts : questions
      const chain: Record<string, unknown> = {}
      for (const m of ['select', 'eq', 'order']) chain[m] = () => chain
      chain.maybeSingle = async () => res
      chain.then = (ok: (v: Res) => unknown, bad?: (e: unknown) => unknown) => Promise.resolve(res).then(ok, bad)
      return chain
    },
  } as unknown as SupabaseClient<Database>
}

describe('fetchQuizSession — texts 조회 실패를 text 귀속으로 추측하지 않는다 (T-0420)', () => {
  it('texts 오류 → reject (text ref 세션을 만들지 않는다)', async () => {
    await expect(fetchQuizSession(client({ data: null, error: { message: 'texts boom' } }), 'u1', 'T1')).rejects.toBeTruthy()
  })
  it('도서 챕터 texts 행 → book ref 그대로', async () => {
    const s = await fetchQuizSession(client({ data: { id: 'T1', title: 'Ch3', library_book_id: 'B1', chapter_idx: 3 }, error: null }), 'u1', 'T1')
    expect(s?.content).toEqual({ type: 'book', id: 'B1', chapter: 3 })
    expect(s?.textTitle).toBe('Ch3')
  })
  it('오류 없는 null → 기존 text ref 그대로', async () => {
    const s = await fetchQuizSession(client({ data: null, error: null }), 'u1', 'T1')
    expect(s?.content).toEqual({ type: 'text', id: 'T1' })
  })
  it('문항 오류 → 기존대로 reject', async () => {
    await expect(fetchQuizSession(client({ data: null, error: null }, { data: null, error: { message: 'q boom' } }), 'u1', 'T1')).rejects.toBeTruthy()
  })
})
