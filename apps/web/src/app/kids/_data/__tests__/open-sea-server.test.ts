// apps/web/src/app/kids/_data/__tests__/open-sea-server.test.ts
import { describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))
vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: () => { throw new Error('운영·시험에서는 DB 를 열지 않는다') } }))
vi.mock('../today-book-server', () => ({ DEV_OPEN_TTL_MS: 300000, devReleaseRows: vi.fn(), shelfBooksOf: vi.fn() }))
vi.mock('@/lib/play-factory/band-stock-server', () => ({ loadDevOpenBooks: vi.fn() }))

import { loadOpenSeaBooks } from '../open-sea-server'

describe('열린 바다 책장 서버(56차)', () => {
  it('운영·시험 환경은 늘 빈 책장 — 개발 열림 목록도 읽지 않는다', async () => {
    const load = vi.fn()
    for (const env of ['production', 'test'] as const) expect((await loadOpenSeaBooks(env, 0, load)).shelf).toEqual([])
    expect(load).not.toHaveBeenCalled()
  })
})
