// apps/web/src/lib/csat/__tests__/browse-level.test.ts
// 서가 `?level=` 난도 거르기(검수 17:27 ③) — 학습지도 0권 자리에서 그 자리(유형 × 난도)의 기출만 열린다. level 이 없으면 지금 그대로.
import { describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))
vi.mock('@/lib/supabase/server', () => ({ createClient: vi.fn() }))
vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: vi.fn() }))

import { EMPTY_FILTER, filterBrowse, type BrowseCatalog, type BrowseItem } from '../browse-model'
import { browseHref, parseBrowseParams } from '../browse-url'
import { latestLevels } from '../browse'
import { selectionFromParams } from '../item-finder'

const item = (id: string, type_id: string, level: BrowseItem['level']): BrowseItem => ({ id, exam_id: id.split('#')[0], no: Number(id.split('#')[1]), type_id, points: 2, lecture: false, sec: 0, map: false, level })
const CATALOG: BrowseCatalog = {
  exams: [{ id: '2026', label: '2026학년도 수능', kind: 'suneung', year: 2026, month: null, grade: null, items: 4 }],
  types: [{ id: 'R-ORDER', name: '글의 순서', status: 'active', items: 3 }, { id: 'R-BLANK', name: '빈칸 추론', status: 'active', items: 1 }],
  items: [item('2026#36', 'R-ORDER', 2), item('2026#37', 'R-ORDER', 3), item('2026#38', 'R-ORDER', null), item('2026#31', 'R-BLANK', 3)],
  error: null,
}

describe('?level= 난도 거르기', () => {
  it('주소 → 조건: 1~4 만 받고 나머지는 버린다', () => {
    expect(parseBrowseParams({ level: '3' }).level).toBe(3)
    expect(parseBrowseParams({ level: '5' }).level).toBeUndefined()
    expect(parseBrowseParams({ level: 'x' }).level).toBeUndefined()
    expect(parseBrowseParams({}).level).toBeUndefined()
  })
  it('유형 × 난도 = 그 자리 문항만 · 난도 없는 문항은 빠진다', () => {
    const sel = selectionFromParams(parseBrowseParams({ type: 'R-ORDER', level: '3' }), CATALOG)
    expect(filterBrowse(CATALOG, sel.filter).map((i) => i.id)).toEqual(['2026#37'])
  })
  it('level 이 없으면 지금 그대로(조건에 키도 생기지 않는다)', () => {
    const sel = selectionFromParams(parseBrowseParams({ type: 'R-ORDER' }), CATALOG)
    expect(sel.filter).not.toHaveProperty('level')
    expect(filterBrowse(CATALOG, sel.filter)).toHaveLength(3)
    expect(filterBrowse(CATALOG, EMPTY_FILTER)).toHaveLength(4)
  })
  it('조건 → 주소에 level 이 실리고, 풀면 빠진다', () => {
    expect(browseHref({ ...EMPTY_FILTER, type: 'R-ORDER', level: 3 }, null)).toBe('/csat/browse?type=R-ORDER&level=3')
    expect(browseHref({ ...EMPTY_FILTER, type: 'R-ORDER', level: 'all' }, null)).toBe('/csat/browse?type=R-ORDER')
  })
  it('대응표: 문항마다 마지막 판의 1~4 단계만', () => {
    const m = latestLevels([
      { item_id: 'a', codebook_rev: 'r1', level: 2, created_at: '2026-11-15T00:00:00Z' },
      { item_id: 'a', codebook_rev: 'r2', level: 4, created_at: '2026-11-16T00:00:00Z' },
      { item_id: 'b', codebook_rev: 'r1', level: 0, created_at: '2026-11-15T00:00:00Z' },
      { item_id: 'c', codebook_rev: 'r2', level: 1, created_at: '2026-11-16T00:00:00Z' },
      { item_id: 'c', codebook_rev: 'r1', level: 3, created_at: '2026-11-14T00:00:00Z' },
    ])
    expect([...m]).toEqual([['a', 4], ['c', 1]])
  })
})
