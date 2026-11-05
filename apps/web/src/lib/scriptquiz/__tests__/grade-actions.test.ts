// apps/web/src/lib/scriptquiz/__tests__/grade-actions.test.ts
import { beforeEach, describe, expect, it, vi } from 'vitest'

const { createClientMock } = vi.hoisted(() => ({ createClientMock: vi.fn() }))

vi.mock('@/lib/supabase/server', () => ({ createClient: createClientMock }))

import { gradeScriptQuizAnswer } from '../grade-actions'

describe('gradeScriptQuizAnswer source validation', () => {
  beforeEach(() => createClientMock.mockReset())

  it.each([
    ['null source', null],
    ['missing source', undefined],
    ['source without kind', {}],
    ['unknown source kind', { kind: 'future' }],
  ])('%s returns the unavailable DTO without creating a client', async (_label, source) => {
    await expect(gradeScriptQuizAnswer(source as never, 'q1', 0)).resolves.toEqual({
      ok: false,
      error: '이 자료를 사용할 수 없어요.',
    })
    expect(createClientMock).not.toHaveBeenCalled()
  })

  it('keeps the sample answer path local', async () => {
    await expect(gradeScriptQuizAnswer({ kind: 'sample' }, 'q1', 0)).resolves.toMatchObject({
      ok: true,
      correct: true,
      correctIndex: 0,
    })
    expect(createClientMock).not.toHaveBeenCalled()
  })

  it('rejects malformed book inputs before creating a client', async () => {
    await expect(gradeScriptQuizAnswer(
      { kind: 'book', bookId: 'not-a-uuid', chapterIdx: 0 },
      '11111111-1111-4111-8111-111111111111',
      0,
    )).resolves.toMatchObject({ ok: false })
    expect(createClientMock).not.toHaveBeenCalled()
  })

  it('keeps the authenticated personal-question lookup unchanged', async () => {
    const calls: Array<[string, string?]> = []
    const query = {
      select(columns: string) { calls.push(['select', columns]); return query },
      eq(column: string, value: string) { calls.push([column, value]); return query },
      async maybeSingle() {
        return { data: { id: 'q1', correct_index: 1, source_snippet: 'source evidence' }, error: null }
      },
    }
    const getUser = vi.fn(async () => ({ data: { user: { id: 'owner-1' } } }))
    const from = vi.fn(() => query)
    createClientMock.mockResolvedValue({ auth: { getUser }, from })

    await expect(gradeScriptQuizAnswer({ kind: 'text', textId: 'text-1' }, 'q1', 1)).resolves.toEqual({
      ok: true,
      correct: true,
      correctIndex: 1,
      sourceSnippet: 'source evidence',
    })
    expect(getUser).toHaveBeenCalledTimes(1)
    expect(from).toHaveBeenCalledWith('quiz_questions')
    expect(calls).toEqual([
      ['select', 'id, correct_index, source_snippet'],
      ['user_id', 'owner-1'],
      ['text_id', 'text-1'],
      ['id', 'q1'],
    ])
  })

  it('submits only the selected chapter item through the guarded grading RPC', async () => {
    const user = { id: 'owner-1' }
    const rpc = vi.fn(async () => ({
      data: [{ id: '11111111-1111-4111-8111-111111111111', correct: true, correct_index: 1, source_snippet: 'evidence' }],
      error: null,
    }))
    const getUser = vi.fn(async () => ({ data: { user }, error: null }))
    const query = {
      select: vi.fn(),
      eq: vi.fn(),
      maybeSingle: vi.fn(async () => ({ data: { status: 'active' }, error: null })),
    }
    query.select.mockReturnValue(query)
    query.eq.mockReturnValue(query)
    const from = vi.fn(() => query)
    createClientMock.mockResolvedValue({ auth: { getUser }, from, rpc })

    await expect(gradeScriptQuizAnswer(
      { kind: 'book', bookId: '22222222-2222-4222-8222-222222222222', chapterIdx: 3 },
      '11111111-1111-4111-8111-111111111111',
      1,
    )).resolves.toEqual({
      ok: true,
      correct: true,
      correctIndex: 1,
      sourceSnippet: 'evidence',
    })
    expect(getUser).toHaveBeenCalledTimes(1)
    expect(from).toHaveBeenCalledWith('user_profiles')
    expect(query.select).toHaveBeenCalledWith('status')
    expect(query.eq).toHaveBeenCalledWith('user_id', 'owner-1')
    expect(rpc).toHaveBeenCalledWith('submit_book_chapter_quiz_answer', {
      p_book_id: '22222222-2222-4222-8222-222222222222',
      p_chapter_idx: 3,
      p_question_id: '11111111-1111-4111-8111-111111111111',
      p_selected_index: 1,
    })
  })

  it('does not submit a chapter answer when authentication is unavailable', async () => {
    const rpc = vi.fn()
    createClientMock.mockResolvedValue({
      auth: { getUser: vi.fn(async () => ({ data: { user: null }, error: null })) },
      rpc,
    })

    await expect(gradeScriptQuizAnswer(
      { kind: 'book', bookId: '22222222-2222-4222-8222-222222222222', chapterIdx: 3 },
      '11111111-1111-4111-8111-111111111111',
      1,
    )).resolves.toMatchObject({ ok: false })
    expect(rpc).not.toHaveBeenCalled()
  })

  it('does not mistake an empty server grading result for a wrong answer', async () => {
    const rpc = vi.fn(async () => ({ data: [], error: null }))
    const query = {
      select: vi.fn(),
      eq: vi.fn(),
      maybeSingle: vi.fn(async () => ({ data: { status: 'active' }, error: null })),
    }
    query.select.mockReturnValue(query)
    query.eq.mockReturnValue(query)
    createClientMock.mockResolvedValue({
      auth: { getUser: vi.fn(async () => ({ data: { user: { id: 'owner-1' } }, error: null })) },
      from: vi.fn(() => query),
      rpc,
    })

    await expect(gradeScriptQuizAnswer(
      { kind: 'book', bookId: '22222222-2222-4222-8222-222222222222', chapterIdx: 3 },
      '11111111-1111-4111-8111-111111111111',
      1,
    )).resolves.toEqual({ ok: false, error: '채점하지 못했어요. 다시 시도해 주세요.' })
    expect(rpc).toHaveBeenCalledTimes(1)
    expect(rpc).toHaveBeenCalledWith('submit_book_chapter_quiz_answer', {
      p_book_id: '22222222-2222-4222-8222-222222222222',
      p_chapter_idx: 3,
      p_question_id: '11111111-1111-4111-8111-111111111111',
      p_selected_index: 1,
    })
  })
})
