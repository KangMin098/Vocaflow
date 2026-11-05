// apps/web/src/lib/scriptquiz/__tests__/chapter-quiz-public.test.ts
import { describe, expect, it, vi } from 'vitest'

import { fetchChapterQuizSession } from '../questions'

describe('fetchChapterQuizSession', () => {
  it('uses the answer-free public RPC and returns only learner-facing fields', async () => {
    const calls: Array<[string, Record<string, unknown> | undefined]> = []
    const rpc = vi.fn((name: string, args?: Record<string, unknown>) => {
      calls.push([name, args])
      if (name === 'select_book_chapter_quiz_public') {
        return Promise.resolve({
          data: [{
            id: 'q1', q_order: 1, type: 'multiple', question: 'Question', question_ko: null,
            options: [{ text: 'A' }, { text: 'B' }],
          }],
          error: null,
        })
      }
      if (name === 'list_book_chapter_quiz_catalog') {
        return Promise.resolve({ data: [{
          book_id: 'book-1', book_title: 'Book', chapter_idx: 2, chapter_title: 'Chapter two',
        }], error: null })
      }
      throw new Error(`Unexpected RPC: ${name}`)
    })
    const client = { rpc } as never

    const session = await fetchChapterQuizSession(client, 'book-1', 2)

    expect(calls).toEqual([
      ['select_book_chapter_quiz_public', { p_book_id: 'book-1', p_chapter_idx: 2 }],
      ['list_book_chapter_quiz_catalog', undefined],
    ])
    expect(session?.questions).toEqual([{
      id: 'q1', type: 'multiple', question: 'Question', options: [{ text: 'A' }, { text: 'B' }],
    }])
    expect(JSON.stringify(session)).not.toMatch(/correct_index|source_snippet/)
  })
})
