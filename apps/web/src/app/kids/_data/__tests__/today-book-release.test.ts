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
