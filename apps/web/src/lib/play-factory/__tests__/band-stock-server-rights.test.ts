// apps/web/src/lib/play-factory/__tests__/band-stock-server-rights.test.ts
// loadStockBooks 권리 매핑(13차 결정 2026-12-24) — 운영 재고 licenseOk 도 openBookRightsOk(source, license).
import { describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))
vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: () => { throw new Error('테스트는 가짜 client 를 넘긴다') } }))

import type { SupabaseClient } from '@supabase/supabase-js'
import { loadStockBooks } from '../band-stock-server'
import { OWN_WORK_LICENSE } from '../play-license'

interface Book { id: string; source: string | null; license: string | null }

function fakeClient(books: Book[]): SupabaseClient {
  const bundles = books.map((b) => ({ book_id: b.id, edition_id: null, revision: 1, status: 'draft', elements: { level: 1 } }))
  const rows = books.map((b) => ({ ...b, title: b.id, age_band: 'kids', word_count: 10, curation_metadata: null, illustrations: [] }))
  const bundleQ = { select: () => bundleQ, is: () => bundleQ, order: () => bundleQ, range: async () => ({ data: bundles, error: null }) }
  const bookQ = { select: () => bookQ, in: async () => ({ data: rows, error: null }) }
  const catQ = { select: () => catQ, in: async () => ({ data: [], error: null }) }
  return { from: (t: string) => (t === 'play_book_bundles' ? bundleQ : t === 'library_books' ? bookQ : catQ) } as unknown as SupabaseClient
}

describe('loadStockBooks — 권리(licenseOk)', () => {
  it('manual 자체 저작물은 통과, 다른 원천의 같은 문자열·조건 붙은 CC 는 막는다, CC BY 는 통과', async () => {
    const out = await loadStockBooks(fakeClient([
      { id: 'own', source: 'manual', license: OWN_WORK_LICENSE },
      { id: 'sw-own', source: 'storyweaver', license: OWN_WORK_LICENSE },
      { id: 'manual-sa', source: 'manual', license: 'CC BY-SA 3.0' },
      { id: 'sw-ccby', source: 'storyweaver', license: 'CC BY 4.0' },
    ]))
    const ok = Object.fromEntries(out.map((b) => [b.bookId, b.licenseOk]))
    expect(ok).toEqual({ own: true, 'sw-own': false, 'manual-sa': false, 'sw-ccby': true })
  })
})
