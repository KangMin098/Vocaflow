// apps/web/src/lib/play-video-sources/__tests__/inventory-server.test.ts
import { describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))
vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: vi.fn() }))

import { InventoryReadError, loadPlayInventory, servedFromLessons, tallyStatus } from '../inventory-server'

type Result = { data?: unknown; count?: number | null; error: { message: string } | null }

/** 표·필터 조합마다 결과를 돌려주는 가짜 클라이언트. 필터는 키 문자열로 이어 붙인다. */
function fakeClient(answer: (key: string) => Result) {
  return {
    from(table: string) {
      const filters: string[] = [table]
      const chain: Record<string, unknown> = {}
      const add = (name: string) => (...args: unknown[]) => { filters.push(`${name}(${args.map(a => JSON.stringify(a)).join(',')})`); return chain }
      for (const name of ['select', 'eq', 'in', 'lte', 'limit']) chain[name] = add(name)
      chain.then = (resolve: (value: Result) => unknown) => resolve(answer(filters.join('.')))
      return chain
    },
  }
}

const count = (n: number | null): Result => ({ count: n, error: null })

function answers(key: string): Result {
  if (key.startsWith('play_open_video_lessons')) return { data: [{ candidate_id: 'c1' }, { candidate_id: 'c2' }, { candidate_id: 'gone' }], error: null }
  if (key.startsWith('play_video_sources')) return { data: [{ id: 'c1', source_id: 'blender', external_id: 'blender-wing-it' }, { id: 'c2', source_id: 'nasa', external_id: 'nasa-x' }], error: null }
  if (key.startsWith('play_book_editions')) return { data: [{ status: 'in_review' }, { status: 'approved' }, { status: 'in_review' }], error: null }
  if (key.startsWith('play_book_bundles')) return { data: [{ status: 'approved' }], error: null }
  if (key.startsWith('library_books')) {
    if (key.includes('lte(')) return count(0)
    if (key.includes('"published"')) return count(20)
    return count(26)
  }
  if (key.includes('emergent')) return count(2856)
  if (key.includes('level')) return count(5331)
  if (key.includes('imported_to_books')) return count(50)
  return count(19828)
}

describe('inventory helpers', () => {
  it('tallies statuses', () => {
    expect(tallyStatus([{ status: 'a' }, { status: 'a' }, { status: 'b' }, {}])).toEqual({ a: 2, b: 1, unknown: 1 })
  })

  it('counts served lessons by source and drops lessons whose candidate is missing', () => {
    expect(servedFromLessons([{ candidate_id: 'c1' }, { candidate_id: 'x' }], [{ id: 'c1', source_id: 'nasa', external_id: 'nasa-a' }]))
      .toEqual({ lessonsPublished: { nasa: 1 }, servedCandidates: ['nasa:nasa-a'] })
  })
})

describe('loadPlayInventory', () => {
  it('reads every count and list', async () => {
    const inv = await loadPlayInventory(fakeClient(answers) as never)
    expect(inv).toEqual({
      lessonsPublished: { blender: 1, nasa: 1 },
      servedCandidates: ['blender:blender-wing-it', 'nasa:nasa-x'],
      storyweaver: { booksPublished: 20, booksReady: 26, booksV01: 0, catalogTotal: 19828, catalogEmergent: 2856, catalogLevel1: 5331, catalogImported: 50 },
      editionsByStatus: { in_review: 2, approved: 1 },
      bundlesByStatus: { approved: 1 },
    })
  })

  it('throws instead of reporting 0 when a count comes back null', async () => {
    const client = fakeClient(key => (key.includes('emergent') ? count(null) : answers(key)))
    await expect(loadPlayInventory(client as never)).rejects.toBeInstanceOf(InventoryReadError)
  })

  it('throws when a list read fails', async () => {
    const client = fakeClient(key => (key.startsWith('play_book_bundles') ? { data: null, error: { message: 'no table' } } : answers(key)))
    await expect(loadPlayInventory(client as never)).rejects.toThrow('책 꾸러미 목록을 읽지 못했습니다.')
  })
})
