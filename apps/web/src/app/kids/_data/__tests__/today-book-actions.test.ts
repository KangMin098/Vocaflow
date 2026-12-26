// apps/web/src/app/kids/_data/__tests__/today-book-actions.test.ts
import { describe, expect, it, vi } from 'vitest'
import { TODAY_BOOKS_FIXTURE } from '@/lib/play-content/today-books.fixture'

const shelf = vi.hoisted(() => ({ extra: [] as typeof import('@/lib/play-content/today-books.fixture').TODAY_BOOKS_FIXTURE }))
const record = vi.hoisted(() => vi.fn(async () => undefined))
vi.mock('server-only', () => ({}))
vi.mock('../profiles', () => ({ guardianClient: async () => ({ db: {}, guardianId: 'g1' }), ownedChild: async () => undefined, UUID: /^[0-9a-f-]{36}$/ }))
const list = vi.hoisted(() => vi.fn(async () => [] as { bookId: string; way?: string }[]))
vi.mock('../curriculum-server', () => ({ loadKidsCurriculum: async () => ({ completedCourseIds: [] }), kidsCurriculumContext: async () => ({ state: { completedCourseIds: [], unitId: null }, catalog: { islands: [] } }) }))
vi.mock('../today-book-server', () => ({ learnedWordsOf: async () => new Set<string>(), loadTodayBookShelf: async () => shelf.extra.length ? [...TODAY_BOOKS_FIXTURE, ...shelf.extra] : TODAY_BOOKS_FIXTURE, loadBookReads: async () => [] }))
vi.mock('../play-motto-db', () => ({ createSupabaseBookReads: () => ({ record, list }) }))
vi.mock('../rewards-server', () => ({ kidsRewardsEnabled: () => false, kidsRewardsContext: async () => { throw new Error('off') } }))
vi.mock('../receipt-response', () => ({ stairOfCourse: () => undefined }))
// 승인 ③: 서버 함수 쓰기. 기본은 「함수 없음」(SQL 적용 전 — 지금처럼 직접 쓴다), 아래 묶음에서 'saved'·오류를 본다.
const byServer = vi.hoisted(() => vi.fn<[unknown, unknown], Promise<'saved' | 'skipped' | 'missing'>>(async () => 'missing'))
vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: () => ({ admin: true }) }))
vi.mock('../server-record-rpc', () => ({ recordBookReadByServer: byServer }))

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

describe('승인 ③ — 서버 함수로만 쓰기', () => {
  it('서버 함수가 있으면 그것으로 쓰고 보호자 세션 직접 쓰기를 부르지 않는다(방식·출처·첫 응답·쪽 초를 넘긴다)', async () => {
    record.mockClear(); byServer.mockClear(); byServer.mockResolvedValueOnce('saved')
    const { recordTodayBookRead } = await import('../today-book-actions')
    const choice = book.questions[0]?.answer ?? 'a'
    await expect(recordTodayBookRead(CHILD, book.id, 'alone', [{ index: 0, choice }], { source: 'more', pageSeconds: [3, Number.NaN] })).resolves.toEqual({ recorded: true })
    expect(record).not.toHaveBeenCalled()
    expect(byServer).toHaveBeenCalledWith({ admin: true }, expect.objectContaining({ guardianId: 'g1', childId: CHILD, bookId: book.id, way: 'alone', source: 'more', responses: [{ index: 0, choice }], pageSeconds: [3, 0] }))
  })
  it('16차: 읽어 주기 층 질문 책은 층 위치·원래 삽화 번호로 응답을 보낸다(틀린 답·보기 밖 그림도 기록 전체를 막지 않는다)', async () => {
    const question = book.questions[0]!
    // 앱 0번 질문 = 층 2번 질문, 보기 그림 = 삽화 [2, 3, 4]
    const layered = { ...question, layer: { index: 2, choices: question.choices.map((_, i) => i + 2) } }
    shelf.extra = [{ ...book, id: 'layer-book', layerQuestions: true, questions: [layered] }]
    const { recordTodayBookRead } = await import('../today-book-actions')
    const send = async (choice: string) => {
      byServer.mockClear(); byServer.mockResolvedValueOnce('saved')
      await expect(recordTodayBookRead(CHILD, 'layer-book', 'aloud', [{ index: 0, choice }])).resolves.toEqual({ recorded: true })
      return (byServer.mock.calls[0] as unknown[])[1] as { responses: unknown }
    }
    expect((await send(question.choices[1]!.image)).responses).toEqual([{ index: 2, choice: '3' }])
    expect((await send(question.choices[0]!.image)).responses).toEqual([{ index: 2, choice: '2' }])
    expect((await send('not-a-choice.png')).responses).toEqual([{ index: 2, choice: '' }])
    shelf.extra = []
  })
  it('서버 함수가 거절하면 직접 쓰기로 우회하지 않는다', async () => {
    record.mockClear(); byServer.mockRejectedValueOnce(new Error('Book read not saved'))
    const { recordTodayBookRead } = await import('../today-book-actions')
    await expect(recordTodayBookRead(CHILD, book.id, 'alone', [])).rejects.toThrow()
    expect(record).not.toHaveBeenCalled()
  })
  it('듣기만도 서버 함수로 — DB 가 같은 날 두 번째를 건너뛰면 recorded false', async () => {
    // 낭독 길이가 있는 책(고정 자료에는 없다 — 낭독 길이가 없으면 서버 함수 전에 끝나 시험이 빈다)
    const clip = { url: '/s.mp3', sha256: 'a'.repeat(64), seconds: 4 }
    const listenBook = { ...book, id: 'voiced-book', pages: book.pages.map(page => ({ ...page, voice: [{ text: page.text, story: clip, clear: null }] })) }
    shelf.extra = [listenBook]
    const { bookStorySeconds } = await import('@/lib/play-content/reading-amount')
    expect(bookStorySeconds(listenBook)).toBe(4 * book.pages.length)
    record.mockClear(); byServer.mockClear(); byServer.mockResolvedValueOnce('skipped')
    list.mockResolvedValueOnce([{ bookId: listenBook!.id, way: 'alone' }])
    const { recordListenOnly } = await import('../today-book-actions')
    await expect(recordListenOnly(CHILD, listenBook!.id)).resolves.toEqual({ recorded: false })
    expect(byServer).toHaveBeenCalledWith({ admin: true }, expect.objectContaining({ bookId: listenBook!.id, way: 'listen', source: 'listen-only', responses: [] }))
    expect(record).not.toHaveBeenCalled()
  })
})
