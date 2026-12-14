// apps/web/src/app/kids/_data/__tests__/today-book-actions.test.ts
import { describe, expect, it, vi } from 'vitest'
import { TODAY_BOOKS_FIXTURE } from '@/lib/play-content/today-books.fixture'

const record = vi.hoisted(() => vi.fn(async () => undefined))
vi.mock('server-only', () => ({}))
vi.mock('../profiles', () => ({ guardianClient: async () => ({ db: {}, guardianId: 'g1' }), ownedChild: async () => undefined, UUID: /^[0-9a-f-]{36}$/ }))
vi.mock('../curriculum-server', () => ({ loadKidsCurriculum: async () => ({ completedCourseIds: [] }) }))
vi.mock('../today-book-server', () => ({ learnedWordsOf: async () => new Set<string>(), loadTodayBookShelf: async () => TODAY_BOOKS_FIXTURE }))
vi.mock('../play-motto-db', () => ({ createSupabaseBookReads: () => ({ record }) }))

const CHILD = '11111111-1111-4111-8111-111111111111'
const book = TODAY_BOOKS_FIXTURE[0]

describe('recordTodayBookRead size cap', () => {
  it('rejects a responses payload over 8 KB before storing', async () => {
    const { recordTodayBookRead } = await import('../today-book-actions')
    await expect(recordTodayBookRead(CHILD, book.id, 'alone', [{ index: 0, choice: 'x'.repeat(9000) }])).rejects.toThrow()
    expect(record).not.toHaveBeenCalled()
  })
  it('rejects arrays longer than the question count', async () => {
    const { recordTodayBookRead } = await import('../today-book-actions')
    const many = Array.from({ length: 11 }, (_, index) => ({ index, choice: 'a' }))
    await expect(recordTodayBookRead(CHILD, book.id, 'alone', many)).rejects.toThrow()
    expect(record).not.toHaveBeenCalled()
  })
  it('stores a normal response', async () => {
    const { recordTodayBookRead } = await import('../today-book-actions')
    await expect(recordTodayBookRead(CHILD, book.id, 'alone', [{ index: 0, choice: book.questions[0]?.answer ?? 'a' }])).resolves.toEqual({ recorded: true })
    expect(record).toHaveBeenCalledTimes(1)
  })
})
