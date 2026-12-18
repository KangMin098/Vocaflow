// apps/web/src/app/kids/_data/__tests__/today-book-release.test.ts
import { describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))
vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: vi.fn() }))
vi.mock('../profiles', () => ({ guardianClient: vi.fn(), ownedChild: vi.fn() }))
vi.mock('../curriculum-server', () => ({ kidsCurriculumContext: vi.fn() }))

describe('today book shelf release filter', () => {
  it('drops dev-release bundles outside development', async () => {
    const { readableBundleRows } = await import('../today-book-server')
    const rows = [{ book_id: 'a', elements: { release: 'dev' } }, { book_id: 'b', elements: {} }, { book_id: 'c', elements: { release: 'prod' } }]
    expect(readableBundleRows(rows, 'production').map(r => r.book_id)).toEqual(['b', 'c'])
    expect(readableBundleRows(rows, 'test').map(r => r.book_id)).toEqual(['b', 'c'])
    expect(readableBundleRows(rows, 'development').map(r => r.book_id)).toEqual(['a', 'b', 'c'])
  })
})

it('distinguishes a failed reread shelf from an empty shelf while daily picks stay optional', async () => {
  const { loadTodayBookShelf } = await import('../today-book-server')
  const { createAdminClient } = await import('@/lib/supabase/admin')
  const limit = vi.fn().mockResolvedValue({ data: null, error: { message: 'internal failure' } })
  const query = { select: () => query, eq: () => query, order: () => query, limit }
  vi.mocked(createAdminClient).mockReturnValue({ from: () => query } as never)
  await expect(loadTodayBookShelf('retry')).rejects.toThrow('책장을 불러오지 못했어요.')
  await expect(loadTodayBookShelf()).resolves.toEqual([])
  limit.mockResolvedValue({ data: [], error: null })
  await expect(loadTodayBookShelf('retry')).resolves.toEqual([])
})
