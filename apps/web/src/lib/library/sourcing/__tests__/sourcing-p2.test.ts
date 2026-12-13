// apps/web/src/lib/library/sourcing/__tests__/sourcing-p2.test.ts
// P2 — ① Gutendex 다운로드 수가 점수에 들어가는지 ② SE·PG 판본이 한 작품 키로 묶이는지
// ③ 그림책·단편 주문 라우팅 ④ Open Library 메타 ⑤ commit 소스 거부.
// Gutendex·gutenberg.org 는 2026-12-04 내내 503 이라 실응답을 녹화하지 못했다 →
// Gutendex 공개 스키마(id·title·authors·translators·subjects·bookshelves·download_count)대로 만든 픽스처로 검증한다.

import { afterEach, describe, expect, it, vi } from 'vitest'

import { gutendexFetcher } from '../../seed-fetchers/gutendex'
import type { FetchBatchResult, SeedRow, SourceFetcher } from '../../seed-fetchers/types'
import { committableSources } from '../committable'
import { routeSource } from '../genre-map'
import { lookupOpenLibrary, parseOlYear } from '../open-library'
import { runPlan } from '../plan'
import { normalizeSourcingRequest, type SourcingRequest } from '../request'
import { fitScore } from '../score'
import { workKey } from '../work-key'
import olFixture from '../../seed-fetchers/__tests__/fixtures/open-library.2026-12-04.json'

const NOW = new Date('2026-12-04T00:00:00Z')

const GUTENDEX_FANTASY = {
  count: 3,
  next: null,
  previous: null,
  results: [
    {
      id: 139,
      title: 'The Lost World',
      authors: [{ name: 'Doyle, Arthur Conan', birth_year: 1859, death_year: 1930 }],
      translators: [],
      subjects: ['Dinosaurs -- Fiction', 'Fantasy fiction', 'Adventure stories'],
      bookshelves: ['Browsing: Fiction', 'Science Fiction'],
      languages: ['en'],
      copyright: false,
      media_type: 'Text',
      formats: { 'image/jpeg': 'https://www.gutenberg.org/cache/epub/139/pg139.cover.medium.jpg' },
      download_count: 9120,
    },
    {
      id: 836,
      title: 'Five Children and It',
      authors: [{ name: 'Nesbit, E. (Edith)', birth_year: 1858, death_year: 1924 }],
      translators: [],
      subjects: ['Fantasy fiction', 'Magic -- Juvenile fiction', 'Wishes -- Juvenile fiction'],
      bookshelves: ["Children's Literature"],
      languages: ['en'],
      copyright: false,
      media_type: 'Text',
      formats: {},
      download_count: 1450,
    },
    {
      id: 5000,
      title: 'The Little Known Tale',
      authors: [{ name: 'Smith, Ann', birth_year: 1850, death_year: 1920 }],
      translators: [],
      subjects: ['Fantasy fiction'],
      bookshelves: [],
      languages: ['en'],
      copyright: false,
      media_type: 'Text',
      formats: {},
      download_count: 40,
    },
  ],
}

function stubFetch(body: unknown) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => new Response(JSON.stringify(body), { status: 200, headers: { 'content-type': 'application/json' } })),
  )
}
afterEach(() => {
  vi.unstubAllGlobals()
})

function req(over: Record<string, unknown> = {}): SourcingRequest {
  const n = normalizeSourcingRequest(
    { utterance: 'x', genres: ['fantasy'], count: 1, ...over },
    ['gutenberg', 'standard_ebooks', 'storyweaver', 'gdl', 'book_dash', 'bloom'],
  )
  if (!n.ok) throw new Error(n.errors.join('; '))
  return n.request
}

const seRow = (o: Partial<SeedRow>): SeedRow => ({
  source: 'standard_ebooks',
  source_id: 'x/y',
  title: 'T',
  author: 'A B',
  author_birth_year: null,
  author_death_year: null,
  language: 'en',
  genre: 'Fantasy',
  subjects: ['Fantasy'],
  popularity_rank: 1,
  cover_url: null,
  source_url: null,
  published_year: null,
  word_count: null,
  ...o,
})
const fixed = (rows: SeedRow[]): SourceFetcher => ({
  fetchBatch: async (): Promise<FetchBatchResult> => ({ source: rows[0]?.source ?? 'gutenberg', total_available: rows.length, fetched: rows, next_offset: null }),
  getOptions: () => ({ sorts: [], genres: [], advanced: [], maxBatch: 50 }),
})

describe('Gutendex 픽스처 — 다운로드 수 신호·판본 묶기', () => {
  it('fetcher 가 download_count 를 popularity_rank 로, 사망연도·번역자 목록을 그대로 넘긴다', async () => {
    stubFetch(GUTENDEX_FANTASY)
    const r = await gutendexFetcher.fetchBatch({ genre: 'fantasy', sort: 'popular', limit: 50 })
    expect(r.fetched.map((x) => [x.source_id, x.popularity_rank, x.author_death_year])).toEqual([
      ['139', 9120, 1930],
      ['836', 1450, 1924],
      ['5000', 40, 1920],
    ])
    expect(r.fetched[0]!.translators).toEqual([])
  })

  it('① 다운로드 수가 소스 안 백분위로 점수에 들어간다(많을수록 위)', async () => {
    stubFetch(GUTENDEX_FANTASY)
    const plan = await runPlan(req(), { fetchers: { gutenberg: gutendexFetcher }, owned: new Map(), now: NOW })
    expect(plan.ranked.map((w) => [w.title, w.pop])).toEqual([
      ['The Lost World', 1],
      ['Five Children and It', 0.5],
      ['The Little Known Tale', 0],
    ])
    // 같은 fit 이면 순서는 pop 이 정한다 — 점수 차 = 0.7 × pop 차
    const [a, , c] = plan.ranked
    expect(a!.score - c!.score).toBeCloseTo(0.7 * 1 + 0.3 * (a!.fit - c!.fit), 2) // 점수는 소수 3자리 반올림
    // PG 는 사망연도를 주므로 권리 판정이 보류 없이 pass
    expect(plan.held).toHaveLength(0)
  })

  it('② SE·PG 판본이 한 작품 키로 묶이고 본문은 SE, 인기 신호는 판본 최댓값', async () => {
    stubFetch(GUTENDEX_FANTASY)
    const plan = await runPlan(req(), {
      fetchers: {
        gutenberg: gutendexFetcher,
        standard_ebooks: fixed([
          seRow({ source_id: 'arthur-conan-doyle/the-lost-world', title: 'The Lost World', author: 'Arthur Conan Doyle', popularity_rank: 5 }),
          seRow({ source_id: 'e-nesbit/five-children-and-it', title: 'Five Children and It', author: 'E. Nesbit', popularity_rank: 1 }),
        ]),
      },
      owned: new Map(),
      now: NOW,
    })
    expect(workKey('The Lost World', 'Doyle, Arthur Conan')).toBe(workKey('The Lost World', 'Arthur Conan Doyle'))
    expect(workKey('Five Children and It', 'Nesbit, E. (Edith)')).toBe(workKey('Five Children and It', 'E. Nesbit'))
    const lost = plan.ranked.find((w) => w.key === 'lost world|doyle')!
    expect(lost.text_edition.source).toBe('standard_ebooks')
    expect(lost.other_editions.map((e) => [e.source, e.popularity_raw])).toEqual([['gutenberg', 9120]])
    expect(lost.pop).toBe(1) // SE 안에서는 2위(0)지만 PG 다운로드 1위(1) — 최댓값
    // SE 에 사망연도가 없어도 PG 판본의 사망연도를 작품에 붙인다
    expect(lost.author_death_year).toBe(1930)
    expect(plan.ranked.filter((w) => w.key.startsWith('five children'))).toHaveLength(1)
  })
})

describe('주문 일반화 — 그림책·단편', () => {
  it('그림책은 장르 없이 주문 가능, 다른 kind 는 장르 필수', () => {
    expect(normalizeSourcingRequest({ utterance: 'x', kind: 'picture_book' }, []).ok).toBe(true)
    expect(normalizeSourcingRequest({ utterance: 'x', kind: 'book' }, []).ok).toBe(false)
  })
  it('그림책 요청은 그림책 소스만, 장편 요청은 그림책 소스를 뺀다', () => {
    const pic = { kind: 'picture_book' as const, genres: [], audience: 'child' as const }
    expect(routeSource('storyweaver', pic).params).toEqual([{ genre: '1' }, { genre: '2' }])
    expect(routeSource('book_dash', pic).params).toEqual([{}])
    expect(routeSource('standard_ebooks', pic)).toMatchObject({ params: null, reason: expect.stringContaining('그림책') })
    const novel = { kind: 'book' as const, genres: ['fantasy' as const], audience: 'teen' as const }
    expect(routeSource('gdl', novel).params).toBeNull()
    expect(routeSource('standard_ebooks', novel).params).toEqual([{ subjectSlug: 'fantasy', sort: 'popularity' }])
  })
  it('단편 요청 — SE 는 shorts 목록을 같이 받고, 두 목록에 걸린 책은 주제를 합쳐 단편 표지를 얻는다', async () => {
    const shortReq = req({ kind: 'short_story', genres: ['mystery'], audience: 'teen' })
    expect(routeSource('standard_ebooks', shortReq).params).toEqual([
      { subjectSlug: 'mystery', sort: 'popularity' },
      { subjectSlug: 'shorts', sort: 'popularity' },
    ])
    // 첫 목록이 예산(count×20)을 채워도 둘째 목록을 부른다
    const mystery = Array.from({ length: 30 }, (_, i) => seRow({ source_id: `m/${i}`, title: `Novel ${i}`, author: `A${i} B`, subjects: ['mystery'], popularity_rank: i + 1 }))
    mystery.push(seRow({ source_id: 'doyle/adv', title: 'The Adventures of Sherlock Holmes', author: 'Arthur Conan Doyle', subjects: ['mystery'], popularity_rank: 31 }))
    const shorts = [seRow({ source_id: 'doyle/adv', title: 'The Adventures of Sherlock Holmes', author: 'Arthur Conan Doyle', subjects: ['shorts'], popularity_rank: 1 })]
    const calls: string[] = []
    const se: SourceFetcher = {
      fetchBatch: async (p) => {
        calls.push(String(p.subjectSlug))
        const rows = p.subjectSlug === 'shorts' ? shorts : mystery
        return { source: 'standard_ebooks', total_available: rows.length, fetched: rows, next_offset: null }
      },
      getOptions: () => ({ sorts: [], genres: [], advanced: [], maxBatch: 50 }),
    }
    const plan = await runPlan({ ...shortReq, count: 1 }, { fetchers: { standard_ebooks: se }, owned: new Map(), now: NOW })
    expect(calls).toEqual(['mystery', 'shorts'])
    const adv = plan.held.find((w) => w.key === 'adventures of sherlock holmes|doyle')!
    expect(adv.subjects).toEqual(['mystery', 'shorts'])
    expect(adv.fit_notes).toContain('단편(집) 표지')
  })
  it('Open Library 는 저자 없는 작품(그림책)을 조회하지 않는다', async () => {
    const seen: string[] = []
    const pic = seRow({ source: 'storyweaver', source_id: 's1', title: 'Pic', author: null, license: 'CC BY 4.0', popularity_rank: 1 })
    await runPlan(req({ kind: 'picture_book', genres: [], audience: 'child' }), {
      fetchers: { storyweaver: fixed([pic]) },
      owned: new Map(),
      now: NOW,
      openLibrary: async (t) => (seen.push(t), null),
    })
    expect(seen).toEqual([])
  })
  it('단편 요청은 단편(집) 표지·짧은 분량을 더 친다', () => {
    const r = req({ kind: 'short_story', genres: ['mystery'], audience: 'teen' })
    const base = { subjects: ['Mystery'], genre: 'Mystery', estVLevel: null }
    const coll = fitScore({ ...base, title: 'The Adventures of Sherlock Holmes', subjects: ['Detective and mystery stories'], wordCount: 104_000 }, r)
    const novel = fitScore({ ...base, title: 'The Hound of the Baskervilles', wordCount: 59_000 }, r)
    const shortOne = fitScore({ ...base, title: 'The Purloined Letter', wordCount: 7_000 }, r)
    expect(coll.fit).toBeGreaterThan(novel.fit)
    expect(shortOne.fit).toBeGreaterThan(novel.fit)
    expect(coll.notes).toContain('단편(집) 표지')
  })
  it('장르 없는 그림책 요청은 장르 감점 없이 가장 쉬운 레벨을 친다', () => {
    const r = req({ kind: 'picture_book', genres: [], audience: 'child' })
    const l1 = fitScore({ title: 'a', subjects: ['children'], genre: 'Level 1', wordCount: null, estVLevel: 2 }, r)
    const l2 = fitScore({ title: 'b', subjects: ['children'], genre: 'Level 2', wordCount: null, estVLevel: 3 }, r)
    expect(l1.fit).toBeGreaterThan(l2.fit)
    expect(l1.notes).not.toContain('장르 표지 약함(검색 결과로만 걸림)')
  })
  it('책별 라이선스(row.license)가 소스 기본값보다 우선 — NC 는 상업 요청에서 탈락', async () => {
    const pic = (o: Partial<SeedRow>) => seRow({ source: 'gdl', genre: 'Picture book', subjects: ['children'], popularity_rank: null, ...o })
    const plan = await runPlan(req({ kind: 'picture_book', genres: [], audience: 'child', count: 2 }), {
      fetchers: {
        gdl: fixed([
          pic({ source_id: 'ok', title: 'Ok Book', license: 'CC-BY-4.0' }),
          pic({ source_id: 'nc', title: 'Nc Book', license: 'cc-by-nc-sa-4-0' }),
        ]),
      },
      owned: new Map(),
      now: NOW,
    })
    expect(plan.ranked.map((w) => [w.title, w.license])).toEqual([['Ok Book', 'CC-BY-4.0']])
    expect(plan.rejected.by_reason['CC NC']).toBe(1)
  })
})

describe('Open Library 메타', () => {
  it('녹화 응답 — 평점 수·want-to-read·저자 사망연도', async () => {
    const urls: string[] = []
    const r = await lookupOpenLibrary('The Lost World', 'Doyle', {
      get: async (url) => {
        urls.push(url)
        const body = url.includes('/authors/') ? olFixture.author_OL161167A : olFixture.search_lost_world_doyle
        return { status: 200, text: JSON.stringify(body), headers: {} }
      },
    })
    expect(r).toEqual({
      work_url: 'https://openlibrary.org/works/OL262460W',
      ratings_count: 48,
      ratings_average: 4.02,
      want_to_read: 584,
      already_read: 90,
      author_name: 'Arthur Conan Doyle',
      author_url: 'https://openlibrary.org/authors/OL161167A',
      author_death_year: 1930,
    })
    expect(urls[1]).toBe('https://openlibrary.org/authors/OL161167A.json')
  })
  it('사망일 자유 형식', () => {
    expect(parseOlYear('7 July 1930')).toBe(1930)
    expect(parseOlYear('1930')).toBe(1930)
    expect(parseOlYear('1930-1931')).toBeNull()
    expect(parseOlYear(undefined)).toBeNull()
  })
  it('plan — 조회 실패·타임아웃은 작품별로 기록하고 점수는 그대로', async () => {
    const rows = [seRow({ source_id: 'a', title: 'Found', popularity_rank: 1 }), seRow({ source_id: 'b', title: 'Broken', popularity_rank: 2 }), seRow({ source_id: 'c', title: 'Hang', popularity_rank: 3 })]
    const fetchers = { standard_ebooks: fixed(rows) }
    const without = await runPlan(req(), { fetchers, owned: new Map(), now: NOW })
    const plan = await runPlan(req(), {
      fetchers,
      owned: new Map(),
      now: NOW,
      timeoutMs: 30,
      openLibrary: async (title) => {
        if (title === 'Broken') throw new Error('HTTP 500')
        if (title === 'Hang') return new Promise(() => {})
        return { work_url: 'u', ratings_count: 3, ratings_average: 4, want_to_read: 10, already_read: 1, author_name: 'A B', author_url: null, author_death_year: 1900 }
      },
    })
    const all = [...plan.ranked, ...plan.held]
    expect(all.find((w) => w.title === 'Found')!.open_library).toMatchObject({ want_to_read: 10, author_death_year: 1900 })
    expect(all.find((w) => w.title === 'Broken')!.open_library).toEqual({ error: 'HTTP 500' })
    expect(all.find((w) => w.title === 'Hang')!.open_library).toMatchObject({ error: expect.stringContaining('timeout') })
    expect(plan.signals).toEqual([{ name: 'open_library', looked_up: 3, found: 1, failed: 2 }])
    // 메타데이터일 뿐 — 점수·권리는 조회 없을 때와 같다
    const strip = (p: typeof plan) => [...p.ranked, ...p.held].map((w) => [w.key, w.score, w.rights.verdict])
    expect(strip(plan)).toEqual(strip(without))
  })
})

describe('committableSources', () => {
  it('CHECK에 허용된 새 소스도 본문 수집기가 없으면 queued·보유 링크 생성 전에 거부한다', () => {
    const result = committableSources(['hathitrust', 'roy_glashan'])
    expect(result.ok).toEqual([])
    expect(result.refused).toHaveLength(2)
    expect(result.refused.every((r) => r.reason.includes('본문 수집기 없음'))).toBe(true)
  })
  it("쪽 그림 입고기가 생긴 Let's Read·African Storybook(2026-12-13)은 적재 가능", () => {
    expect(committableSources(['lets_read', 'african_storybook'])).toEqual({ ok: ['lets_read', 'african_storybook'], refused: [] })
  })
  it('그림책 소스 3종(20261204130000 제약 확장)은 적재 가능', () => {
    const r = committableSources(['standard_ebooks', 'gdl', 'storyweaver', 'book_dash', 'gdl', 'bloom'])
    expect(r.ok).toEqual(['standard_ebooks', 'gdl', 'storyweaver', 'book_dash', 'bloom'])
    expect(r.refused).toEqual([])
  })
  it('두 제약 모두에 없는 소스는 거부 — 사유에 두 표', () => {
    const r = committableSources(['standard_ebooks', 'unknown_src'])
    expect(r.ok).toEqual(['standard_ebooks'])
    expect(r.refused.map((x) => x.source)).toEqual(['unknown_src'])
    expect(r.refused[0]!.reason).toContain('library_seed_catalog·library_books')
  })
  it('한 표에만 있으면 그 표를 사유에 적는다', () => {
    const r = committableSources(['wikisource'])
    expect(r.refused[0]!.reason).toMatch(/^library_seed_catalog source CHECK/)
  })
  it('제약이 바뀌면(주입) 통과', () => {
    const r = committableSources(['x'], { seedCatalog: ['x'], libraryBooks: ['x'] })
    expect(r).toEqual({ ok: ['x'], refused: [] })
  })
})
