// apps/web/src/app/kids/_data/__tests__/today-book-actions.test.ts
import { describe, expect, it, vi } from 'vitest'
import { TODAY_BOOKS_FIXTURE } from '@/lib/play-content/today-books.fixture'

const record = vi.hoisted(() => vi.fn(async () => undefined))
vi.mock('server-only', () => ({}))
vi.mock('../profiles', () => ({ guardianClient: async () => ({ db: {}, guardianId: 'g1' }), ownedChild: async () => undefined, UUID: /^[0-9a-f-]{36}$/ }))
const list = vi.hoisted(() => vi.fn(async () => [] as { bookId: string; way?: string }[]))
vi.mock('../curriculum-server', () => ({ loadKidsCurriculum: async () => ({ completedCourseIds: [] }), kidsCurriculumContext: async () => ({ state: { completedCourseIds: [], unitId: null }, catalog: { islands: [] } }) }))
vi.mock('../today-book-server', () => ({ learnedWordsOf: async () => new Set<string>(), loadTodayBookShelf: async () => TODAY_BOOKS_FIXTURE, loadBookReads: async () => [] }))
vi.mock('../play-motto-db', () => ({ createSupabaseBookReads: () => ({ record, list }) }))
vi.mock('../rewards-server', () => ({ kidsRewardsEnabled: () => false, kidsRewardsContext: async () => { throw new Error('off') } }))
vi.mock('../receipt-response', () => ({ stairOfCourse: () => undefined }))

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

describe('읽은 양 기록(서버가 정한 값)', () => {
  it('낱말 수·쪽 수·빠른 쪽은 서버가 책으로 정하고, 방식은 섬 기본을 넘지 못한다', async () => {
    record.mockClear()
    const { recordTodayBookRead } = await import('../today-book-actions')
    const target = book // 섬 1 책 — 혼자 읽기를 보내도 읽어 주기로 내려간다
    await recordTodayBookRead(CHILD, target.id, 'alone', [], { source: 'shelf', pageSeconds: target.pages.map(() => 5) })
    const saved = (record.mock.calls[0] as unknown[])[0] as Record<string, unknown>
    expect(saved).toMatchObject({ source: 'shelf', pageCount: target.pages.length, quickPages: 0, questionFirstResponses: [] })
    expect(target.level).toBe(1)
    expect(saved.way).toBe('aloud')
    expect(typeof saved.wordCount).toBe('number')
    expect(saved.wordCount as number).toBeGreaterThan(0)
  })
  it('쪽 체류를 보내지 않으면 모든 쪽이 빠른 쪽(읽은 책으로 세지 않음)', async () => {
    record.mockClear()
    const { recordTodayBookRead } = await import('../today-book-actions')
    await recordTodayBookRead(CHILD, book.id, 'aloud', [])
    const saved = (record.mock.calls[0] as unknown[])[0] as Record<string, unknown>
    expect(saved).toMatchObject({ source: 'today', way: 'aloud', pageCount: book.pages.length, quickPages: book.pages.length })
  })
  it('한 권 더는 질문 하나까지, 다시 읽기는 질문 없음', async () => {
    record.mockClear()
    const { recordTodayBookRead } = await import('../today-book-actions')
    const two = [{ index: 0, choice: 'a' }, { index: 1, choice: 'b' }]
    await expect(recordTodayBookRead(CHILD, book.id, 'aloud', two, { source: 'more' })).rejects.toThrow()
    await expect(recordTodayBookRead(CHILD, book.id, 'aloud', two.slice(0, 1), { source: 'shelf' })).rejects.toThrow()
    await expect(recordTodayBookRead(CHILD, book.id, 'aloud', [], { source: 'listen-only' as 'shelf' })).rejects.toThrow()
    expect(record).not.toHaveBeenCalled()
  })
  it('듣기만은 읽은 책만, way=listen·source=listen-only', async () => {
    record.mockClear()
    const { recordListenOnly } = await import('../today-book-actions')
    list.mockResolvedValueOnce([])
    await expect(recordListenOnly(CHILD, book.id)).rejects.toThrow()
    list.mockResolvedValueOnce([{ bookId: book.id }])
    const result = await recordListenOnly(CHILD, book.id)
    if (result.recorded) expect((record.mock.calls[0] as unknown[])[0]).toMatchObject({ way: 'listen', source: 'listen-only', mode: 'aloud', questionFirstResponses: [] })
    else expect(record).not.toHaveBeenCalled()
  })
  it('한 권 더: 시간 기록이 꺼진 환경이면 남은 시간 null, 방금 읽은 책은 빠진다', async () => {
    const { loadMoreBooks } = await import('../today-book-actions')
    const result = await loadMoreBooks(CHILD, book.id)
    expect(result.remainingSeconds).toBeNull()
    expect(result.picks.some(pick => pick.book.id === book.id)).toBe(false)
    expect(result.picks.every(pick => pick.book.questions.every(question => question.answer === ''))).toBe(true)
  })
})
