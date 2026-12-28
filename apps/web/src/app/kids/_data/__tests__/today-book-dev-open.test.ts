// apps/web/src/app/kids/_data/__tests__/today-book-dev-open.test.ts
// 계약 판 9 §27 — 개발에서 열리는 책을 오늘의 책·한 권 더·내 책장 후보로 합치는 경계(개발 전용 · 읽지 못하면 지금처럼).
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { bundleToTodayBook, todayBookShelf, withDevOpenRows, type ShelfBook, type ShelfBundleRow } from '@/lib/play-content/today-book-shelf'

vi.mock('server-only', () => ({}))
vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: vi.fn() }))
vi.mock('@/lib/play-factory/band-stock-server', () => ({ loadDevOpenBooks: vi.fn() }))
vi.mock('../profiles', () => ({ guardianClient: vi.fn(), ownedChild: vi.fn() }))
vi.mock('../curriculum-server', () => ({ kidsCurriculumContext: vi.fn() }))

const q = (answer: string) => ({ promptAudio: '/a/q.wav', prompt: 'Which?', choices: [{ image: answer, imageAlt: 'a' }, { image: '/x/o.webp', imageAlt: 'b' }], answer })
const elements = (over: Record<string, unknown> = {}) => ({
  level: 3, narration: [{ page: 1, audio: '/a/p1.wav' }], page_words: [{ page: 1, text: 'A cat.', words: ['cat'] }],
  motto_questions: [q('/i/1.webp'), q('/i/1.webp'), q('/i/1.webp')], ...over,
})
const shelfBook = (id: string): ShelfBook => ({ id, title: id, illustrations: [{ idx: 0, url: '/i/1.webp', alt: 'a cat' }] })
const row = (book_id: string, status: string, revision: number, over: Record<string, unknown> = {}): ShelfBundleRow => ({ book_id, status, revision, elements: elements(over) })

describe('bundleToTodayBook · todayBookShelf — 개발 열림', () => {
  it('승인 전 꾸러미는 개발 열림 목록에 있을 때만 후보', () => {
    expect(bundleToTodayBook(row('d', 'draft', 2), shelfBook('d'))).toBeNull()
    expect(bundleToTodayBook(row('d', 'draft', 2), shelfBook('d'), { devOpen: new Set(['d']) })?.revision).toBe(2)
    expect(bundleToTodayBook(row('d', 'draft', 2), shelfBook('d'), { devOpen: new Set(['other']) })).toBeNull()
  })
  it('개발 행이 재료 부족으로 빠지면 승인 행으로 이어 본다 · 승인 행은 앞처럼 첫 것만', () => {
    const broken = row('b', 'draft', 3, { motto_questions: [] })
    const shelf = todayBookShelf([broken, row('b', 'approved', 2)], [shelfBook('b')], { devOpen: new Set(['b']) })
    expect(shelf.map(b => [b.id, b.revision])).toEqual([['b', 2]])
    const approvedBroken = todayBookShelf([row('c', 'approved', 3, { motto_questions: [] }), row('c', 'approved', 2)], [shelfBook('c')])
    expect(approvedBroken).toEqual([])
  })
  it('withDevOpenRows — 목록 안의 승인 전 최신 개정만, 승인 판보다 옛 개정은 버림', () => {
    const approved = [row('a', 'approved', 3), row('b', 'approved', 1)]
    const dev = [row('a', 'draft', 2), row('b', 'draft', 4), row('b', 'draft', 5), row('x', 'draft', 9)]
    const merged = withDevOpenRows(approved, dev, new Set(['a', 'b']))
    expect(merged.map(r => [r.book_id, r.status, r.revision])).toEqual([['b', 'draft', 5], ['a', 'approved', 3], ['b', 'approved', 1]])
  })
})

describe('devOpenBookIds — 개발 전용 · 기억 · 실패', () => {
  beforeEach(async () => { (await import('../today-book-server')).resetDevOpenBookIds() })
  it('운영·시험 환경은 읽지 않고 빈 집합', async () => {
    const { devOpenBookIds } = await import('../today-book-server')
    const load = vi.fn().mockResolvedValue([{ bookId: 'a' }])
    expect([...await devOpenBookIds('production', 0, load)]).toEqual([])
    expect([...await devOpenBookIds('test', 0, load)]).toEqual([])
    expect(load).not.toHaveBeenCalled()
  })
  it('개발에서 목록을 읽고 TTL 동안 다시 읽지 않는다 · TTL 경계에서 다시 읽는다', async () => {
    const { devOpenBookIds, DEV_OPEN_TTL_MS } = await import('../today-book-server')
    const load = vi.fn().mockResolvedValue([{ bookId: 'a' }, { bookId: 'b' }])
    expect([...await devOpenBookIds('development', 1000, load)]).toEqual(['a', 'b'])
    await devOpenBookIds('development', 1000 + DEV_OPEN_TTL_MS - 1, load)
    expect(load).toHaveBeenCalledTimes(1)
    await devOpenBookIds('development', 1000 + DEV_OPEN_TTL_MS, load)
    expect(load).toHaveBeenCalledTimes(2)
  })
  it('읽지 못하면 빈 집합(오늘의 책은 지금처럼 승인 꾸러미만)', async () => {
    const { devOpenBookIds } = await import('../today-book-server')
    expect([...await devOpenBookIds('development', 0, () => Promise.reject(new Error('down')))]).toEqual([])
  })
  it('실패는 기억하지 않는다 — 다음 요청이 다시 읽고, 그 사이에는 마지막으로 읽은 목록을 쓴다(19차 걷기)', async () => {
    const { devOpenBookIds, DEV_OPEN_TTL_MS } = await import('../today-book-server')
    const good = vi.fn().mockResolvedValue([{ bookId: 'a' }])
    expect([...await devOpenBookIds('development', 0, good)]).toEqual(['a'])
    const down = vi.fn().mockRejectedValue(new Error('down'))
    expect([...await devOpenBookIds('development', DEV_OPEN_TTL_MS, down)]).toEqual(['a'])
    const again = vi.fn().mockResolvedValue([{ bookId: 'b' }])
    expect([...await devOpenBookIds('development', DEV_OPEN_TTL_MS + 1, again)]).toEqual(['b'])
    expect(again).toHaveBeenCalledTimes(1)
  })
})

describe('loadTodayBookShelf — 개발에서만 열린 책 합치기', () => {
  beforeEach(async () => { (await import('../today-book-server')).resetDevOpenBookIds(); vi.unstubAllEnvs() })
  function client(approved: ShelfBundleRow[], dev: ShelfBundleRow[], books: ShelfBook[]) {
    const calls: string[] = []
    const from = (table: string) => {
      const q: Record<string, unknown> = {}
      let devQuery = false
      for (const m of ['select', 'eq', 'order', 'is', 'neq']) q[m] = (...args: unknown[]) => { if (m === 'neq') devQuery = true; calls.push(`${table}.${m}:${String(args[0])}`); return q }
      q.in = (...args: unknown[]) => { calls.push(`${table}.in:${String(args[0])}`); return table === 'library_books' ? Promise.resolve({ data: books, error: null }) : q }
      q.limit = () => Promise.resolve({ data: devQuery ? dev : approved, error: null })
      return q
    }
    return { client: { from }, calls }
  }
  it('개발: 열린 책의 승인 전 개발 발행 판이 후보가 된다 · 개발 발행 표시가 없는 승인 전 판은 아니다', async () => {
    vi.stubEnv('NODE_ENV', 'development')
    const { loadDevOpenBooks } = await import('@/lib/play-factory/band-stock-server')
    vi.mocked(loadDevOpenBooks).mockResolvedValue([{ bookId: 'd', title: 'd', island: 3, bands: [], narrationSets: ['clear'], kind: 'read_aloud', groups: [], usageBands: [], meaningLemmas: [], premeetWords: [], nameWords: [] }, { bookId: 'n', title: 'n', island: 3, bands: [], narrationSets: ['clear'], kind: 'read_aloud', groups: [], usageBands: [], meaningLemmas: [], premeetWords: [], nameWords: [] }])
    const { createAdminClient } = await import('@/lib/supabase/admin')
    const fake = client([row('a', 'approved', 1)], [row('d', 'draft', 2, { release: 'dev' }), row('n', 'draft', 2)], [shelfBook('a'), shelfBook('d'), shelfBook('n')])
    vi.mocked(createAdminClient).mockReturnValue(fake.client as never)
    const { loadTodayBookShelf } = await import('../today-book-server')
    expect((await loadTodayBookShelf('retry', 0)).map(b => b.id).sort()).toEqual(['a', 'd'])
  })
  it('시험·운영: 개발 열림 목록을 읽지 않고 승인 꾸러미만', async () => {
    vi.stubEnv('NODE_ENV', 'production')
    const { loadDevOpenBooks } = await import('@/lib/play-factory/band-stock-server')
    vi.mocked(loadDevOpenBooks).mockClear()
    const { createAdminClient } = await import('@/lib/supabase/admin')
    // 운영 소리 관문(audio-provenance.ts) — 운영은 출처가 확인된 소리만. 'a' 는 출처를 적고, 'u' 는 출처 모름 소리('/a/*.wav')라 빠진다.
    const fake = client([row('a', 'approved', 1, { audio_source: 'human' }), row('u', 'approved', 1)], [row('d', 'draft', 2, { release: 'dev' })], [shelfBook('a'), shelfBook('u'), shelfBook('d')])
    vi.mocked(createAdminClient).mockReturnValue(fake.client as never)
    const { loadTodayBookShelf } = await import('../today-book-server')
    expect((await loadTodayBookShelf('retry', 0)).map(b => b.id)).toEqual(['a'])
    expect(loadDevOpenBooks).not.toHaveBeenCalled()
    expect(fake.calls.some(c => c.includes('.neq'))).toBe(false)
  })
})
