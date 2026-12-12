// apps/web/src/lib/curriculum/__tests__/band-shelf-load.test.ts
// /for/* 「지금 열린 자료」 — 구간 서가 규칙(지시함 ⑩-2)이 책·글 수와 서가 목록에 걸리는지.

import { describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

import { loadBandOpenCounts, loadBandReadAlongCount, loadBandShelf } from '../load'

type Row = Record<string, unknown>

/** select→eq→gte→lte→order*→limit 체인을 흉내 낸다. 범위 필터는 실제로 건다. */
function fakeClient(tables: Record<string, Row[] | Error>) {
  return {
    from(table: string) {
      let lo = -Infinity
      let hi = Infinity
      const q = {
        select: () => q,
        eq: () => q,
        gte: (_c: string, v: number) => ((lo = v), q),
        lte: (_c: string, v: number) => ((hi = v), q),
        order: () => q,
        limit: () => {
          const t = tables[table]
          if (t instanceof Error) return Promise.resolve({ data: null, error: { message: t.message } })
          const data = (t ?? []).filter((r) => {
            const l = r['readable_from_v'] as number
            return l >= lo && l <= hi
          })
          return Promise.resolve({ data, error: null })
        },
      }
      return q
    },
  }
}

const BOOKS: Row[] = [
  { title: 'Picture A', author: 'x', readable_from_v: 3, age_band: 'kids' },
  { title: 'Novel B', author: 'y', readable_from_v: 3, age_band: 'teen' },
  { title: 'Fable C', author: null, readable_from_v: 4, age_band: 'all' },
  { title: 'Play D', author: null, readable_from_v: 4, age_band: 'adult' },
  { title: 'Unjudged E', author: null, readable_from_v: 5, age_band: null },
  { title: 'Far F', author: null, readable_from_v: 9, age_band: 'kids' },
]
const ARTICLES: Row[] = [
  { readable_from_v: 3, age_band: 'all' },
  { readable_from_v: 4, age_band: 'teen' },
  { readable_from_v: 5, age_band: 'all' },
]

describe('loadBandOpenCounts', () => {
  const db = fakeClient({ library_books: BOOKS, library_articles: ARTICLES })

  it('고등은 kids·adult 를 세지 않는다', async () => {
    expect(await loadBandOpenCounts(db, 'high', 3, 8)).toEqual({ book: 3, article: 3 })
  })

  it('초등은 kids·all 만 센다(미판정 제외)', async () => {
    expect(await loadBandOpenCounts(db, 'elementary', 1, 6)).toEqual({ book: 2, article: 2 })
  })

  it('일반은 adult 를 센다', async () => {
    expect(await loadBandOpenCounts(db, 'general', 0, 11)).toEqual({ book: 4, article: 3 })
  })

  it('못 읽은 표는 null — 0 으로 접지 않는다', async () => {
    const broken = fakeClient({ library_books: new Error('boom'), library_articles: ARTICLES })
    const r = await loadBandOpenCounts(broken, 'middle', 2, 7)
    expect(r.book).toBeNull()
    expect(r.article).toBe(3)
  })
})

describe('loadBandShelf', () => {
  const db = fakeClient({ library_books: BOOKS })

  it('고등 서가에 그림책(kids)이 없다', async () => {
    const shelf = await loadBandShelf(db, 'high', 3, 8)
    expect(shelf?.map((b) => b.title)).toEqual(['Novel B', 'Fable C', 'Unjudged E'])
  })

  it('미취학·초등 서가는 kids 를 칸 안에서 앞에 둔다', async () => {
    const shelf = await loadBandShelf(db, 'elementary', 1, 6)
    expect(shelf?.map((b) => b.title)).toEqual(['Picture A', 'Fable C'])
    expect(shelf?.[0]).toEqual({ title: 'Picture A', author: 'x', level: 3 })
  })

  it('limit 를 지킨다', async () => {
    expect(await loadBandShelf(db, 'general', 0, 11, 2)).toHaveLength(2)
  })

  it('못 읽으면 null', async () => {
    expect(await loadBandShelf(fakeClient({ library_books: new Error('x') }), 'high', 3, 8)).toBeNull()
  })
})

describe('loadBandReadAlongCount', () => {
  function rangeClient(rows: Row[] | null, errorMessage?: string) {
    let lo = -Infinity
    let hi = Infinity
    const q = {
      select: () => q,
      eq: () => q,
      gte: (_c: string, v: number) => ((lo = v), q),
      lte: (_c: string, v: number) => ((hi = v), q),
      limit: () =>
        Promise.resolve(
          errorMessage
            ? { data: null, error: { code: '42703', message: errorMessage } }
            : { data: (rows ?? []).filter((r) => (r['read_along_from_v'] as number) >= lo && (r['read_along_from_v'] as number) <= hi), error: null },
        ),
    }
    return { from: () => q }
  }

  it('함께 읽는 칸이 범위 안이고 서가에 오르는 책만 센다', async () => {
    const db = rangeClient([
      { read_along_from_v: 1, age_band: 'kids' },
      { read_along_from_v: 2, age_band: 'all' },
      { read_along_from_v: 2, age_band: 'adult' },
      { read_along_from_v: 7, age_band: 'kids' },
    ])
    expect(await loadBandReadAlongCount(db, 'elementary', 0, 3)).toBe(2)
  })

  it('열이 아직 없으면 null(0 으로 접지 않는다)', async () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const db = rangeClient(null, 'column library_books.read_along_from_v does not exist')
    expect(await loadBandReadAlongCount(db, 'preschool', 0, 2)).toBeNull()
    spy.mockRestore()
  })
})
