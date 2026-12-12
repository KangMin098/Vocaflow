// apps/web/src/lib/library/sourcing/__tests__/catalog-plan.test.ts
import { afterEach, describe, expect, it, vi } from 'vitest'

import type { CatalogCurationMeta, CatalogRights } from '../../catalog/contract'
import { audienceOk, planFromCatalog, toSeedRow, type CatalogRow } from '../catalog-plan'
import { defaultAfter, normalizeSourcingRequest, type SourcingRequest } from '../request'
import { validateSelection } from '../selection'

const NOW = new Date('2026-12-04T00:00:00Z')

function req(over: Record<string, unknown> = {}): SourcingRequest {
  const n = normalizeSourcingRequest(
    { utterance: '판타지 teen 3권 큐레이션해줘', genres: ['fantasy'], audience: 'teen', count: 1, ...over } as never,
    ['gutenberg', 'standard_ebooks', 'storyweaver'],
  )
  if (!n.ok) throw new Error(n.errors.join())
  return n.request
}

const passRights = (death = 1900): CatalogRights => ({
  us: 'free',
  kr: 'free',
  commercial: true,
  derivatives: true,
  verdict: 'pass',
  reasons: [],
  evidence_urls: [],
  author_death_year: death,
  decided_at: '2026-12-04',
})

function row(id: string, over: Partial<CatalogRow> = {}, meta: CatalogCurationMeta | null = null): CatalogRow {
  return {
    source: 'gutenberg',
    source_id: id,
    title: `Book ${id}`,
    author: `Author ${id}`,
    author_birth_year: 1850,
    author_death_year: 1900,
    language: 'en',
    genre: null,
    subjects: ['Fantasy fiction'],
    popularity_rank: 100,
    cover_url: null,
    source_url: `https://www.gutenberg.org/ebooks/${id}`,
    published_year: 1900,
    word_count: 50_000,
    est_v_level: null,
    imported_to_books: false,
    imported_book_id: null,
    curation_meta: meta,
    ...over,
  }
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('planFromCatalog — 카탈로그 질의(S1)', () => {
  it('단독 도서 2,999단어는 제외하고 3,000단어와 아직 미계측인 후보는 유지한다', () => {
    const meta = { rights: passRights() }
    const result = planFromCatalog(req(), [
      row('short', { word_count: 2999 }, meta),
      row('enough', { word_count: 3000 }, meta),
      row('unknown', { word_count: null }, meta),
    ], { owned: new Map(), now: NOW })
    expect(result.ranked.map((work) => work.text_edition.source_id).sort()).toEqual(['enough', 'unknown'])
  })
  it('발행연도·미국 발행국 조건은 미상·다른 연대·다른 나라를 제외하며 본문 부재를 알린다', () => {
    const request = req({ publication: { minYear: 1950, maxYear: 1959, country: 'US' } })
    const meta = { rights: passRights(), publication_country: 'US', body_source: null }
    const result = planFromCatalog(request, [
      row('yes', { published_year: 1955 }, meta),
      row('old', { published_year: 1900 }, meta),
      row('unknown', { published_year: null }, meta),
      row('foreign', { published_year: 1955 }, { ...meta, publication_country: 'GB' }),
    ], { owned: new Map(), now: NOW })
    expect(result.ranked.map((w) => w.text_edition.source_id)).toEqual(['yes'])
    expect(result.ranked[0]!.fit_notes.join(' ')).toContain('본문 경로 없음')
    expect(normalizeSourcingRequest({ utterance: '추천', genres: ['fantasy'], publication: { minYear: 1960, maxYear: 1950 } }, []).ok).toBe(false)
  })
  it('만화는 만화 주문에만, 백룸 공포는 teen 이상에만 나온다', () => {
    const comic = row('comic', { source: 'pepper_carrot' as never }, { content_type: 'comic', rights: passRights() })
    expect(planFromCatalog(req(), [comic], { owned: new Map(), now: NOW }).ranked).toHaveLength(0)
    expect(planFromCatalog(req({ kind: 'comic' }), [comic], { owned: new Map(), now: NOW }).ranked).toHaveLength(1)
    const backroom = row('level', { source: 'backrooms_wiki' as never, subjects: ['Horror'] }, { content_type: 'short_story', rights: passRights() })
    expect(planFromCatalog(req({ kind: 'short_story', genres: ['horror'], audience: 'child' }), [backroom], { owned: new Map(), now: NOW }).ranked).toHaveLength(0)
    expect(planFromCatalog(req({ kind: 'short_story', genres: ['horror'], audience: 'teen' }), [backroom], { owned: new Map(), now: NOW }).ranked).toHaveLength(1)
  })
  it('한국 SCP 요청은 origin_branch=ko 만 후보로 남긴다', () => {
    const request = req({ utterance: '한국 SCP 추천해줘', kind: 'short_story', genres: ['horror'], originBranch: 'ko' })
    const ko = row('ko', { source: 'scp_int' as never, genre: 'SCP article', subjects: [] }, { content_type: 'short_story', origin_branch: 'ko', rights: passRights(), value: { audience_fit: { child: 0, teen: 0.6, adult: 0.6 } } })
    const other = row('jp', { source: 'scp_int' as never, genre: 'SCP article', subjects: [] }, { content_type: 'short_story', origin_branch: 'jp', rights: passRights(), value: { audience_fit: { child: 0, teen: 0.6, adult: 0.6 } } })
    expect(planFromCatalog(request, [ko, other], { owned: new Map(), now: NOW }).ranked.map((x) => x.text_edition.source_id)).toEqual(['ko'])
  })
  it('특정 세부 장르 없는 청소년 소설도 fiction 요청의 HathiTrust 보류 후보로 제시한다', () => {
    const candidate = row('youth', { source: 'hathitrust' as never, genre: 'Juvenile', subjects: ['Juvenile fiction'], published_year: 1955 }, { publication_country: 'US', body_source: null, rights: { ...passRights(), verdict: 'hold', reasons: ['본국 미확인'] } })
    const result = planFromCatalog(req({ genres: ['fiction'], publication: { minYear: 1950, maxYear: 1959, country: 'US' } }), [candidate], { owned: new Map(), now: NOW })
    expect(result.held).toHaveLength(1)
    expect(result.held[0]!.fit_notes.join(' ')).toContain('본문 경로 없음')
  })
  it('① 외부 호출 0 — fetch 가 던져도 후보가 나온다', () => {
    const fetchSpy = vi.fn(() => {
      throw new Error('external fetch forbidden')
    })
    vi.stubGlobal('fetch', fetchSpy)
    const r = planFromCatalog(req(), [row('1', {}, { rights: passRights(), value: { popularity: { pct: 0.9, raw: 5000, signal: 'pg_downloads', as_of: '2026-12-04' }, appeal: '용과 마법' } })], {
      owned: new Map(),
      now: NOW,
    })
    expect(fetchSpy).not.toHaveBeenCalled()
    expect(r.mode).toBe('catalog')
    expect(r.ranked).toHaveLength(1)
    expect(r.ranked[0]!.appeal).toBe('용과 마법')
    expect(r.ranked[0]!.pop).toBe(0.9)
  })

  it('언어 — LibriVox 의 「English」 도 영어로, 다른 언어는 뺀다', () => {
    const meta = { rights: passRights() }
    const r = planFromCatalog(req(), [row('en', { language: 'English' }, meta), row('de', { language: 'German' }, meta)], { owned: new Map(), now: NOW })
    expect(r.ranked.map((w) => w.title)).toHaveLength(1)
  })

  it('장르(영어 subjects·한국어 genre_norm) 로 거른다', () => {
    const r = planFromCatalog(
      req(),
      [
        row('1', { subjects: ['Detective'] }),
        row('2', { subjects: [] }, { genre_norm: '판타지 소설' }),
        row('3', { subjects: ['Fantasy'] }),
      ],
      { owned: new Map(), now: NOW },
    )
    const ids = [...r.ranked, ...r.held].map((w) => w.text_edition.source_id).sort()
    expect(ids).toEqual(['2', '3'])
  })

  it('rights reject 은 후보에 없고, 미판정은 hold 로 표시', () => {
    const r = planFromCatalog(
      req(),
      [row('1', {}, { rights: { ...passRights(1970), verdict: 'reject', kr: 'restricted', reasons: ['한국 사후 70년'] } }), row('2'), row('3', {}, { rights: passRights() })],
      { owned: new Map(), now: NOW },
    )
    expect(r.rejected.total).toBe(1)
    expect(r.ranked.map((w) => w.text_edition.source_id)).toEqual(['3'])
    expect(r.held.map((w) => w.text_edition.source_id)).toEqual(['2'])
    expect(r.held[0]!.catalog.rights_decided).toBe(false)
  })

  it('보유(work.owned_book_id·imported·작품 키)와 비대표 판본은 뺀다', () => {
    const r = planFromCatalog(
      req({ count: 2 }),
      [
        row('1', {}, { rights: passRights(), work: { key: 'k1', primary: true, alternates: [], owned_book_id: 'b1' } }),
        row('2', { imported_to_books: true }, { rights: passRights() }),
        row('3', { title: 'Owned Title', author: 'X Smith' }, { rights: passRights() }),
        row('4', {}, { rights: passRights(), work: { key: 'k4', primary: false, alternates: [], owned_book_id: null } }),
        row('5', {}, { rights: passRights(), work: { key: 'k5', primary: true, alternates: [], owned_book_id: null } }),
      ],
      { owned: new Map([['owned title|smith', 'library_books:published']]), now: NOW },
    )
    expect(r.already_owned.map((o) => o.title).sort()).toEqual(['Book 1', 'Book 2', 'Owned Title'])
    expect(r.ranked.map((w) => w.key)).toEqual(['k5'])
    expect(r.catalog.excluded['대표 판본 아님(work.primary=false)']).toBe(1)
  })

  it('대상 — audience_fit 우선, 없으면 age_band', () => {
    expect(audienceOk(row('1', {}, { value: { audience_fit: { child: 0.1, teen: 0.2, adult: 0.9 } } }), 'teen')).toBe(false)
    expect(audienceOk(row('1', {}, { age_band: '18+' }), 'teen')).toBe(false)
    expect(audienceOk(row('1', {}, { age_band: '13+' }), 'teen')).toBe(true)
    expect(audienceOk(row('1'), 'child')).toBe(true)
  })

  it('인기 신호 없으면 인기 성분 0 — 있는 쪽이 앞선다', () => {
    const r = planFromCatalog(
      req({ count: 2 }),
      [row('1', {}, { rights: passRights() }), row('2', {}, { rights: passRights(), value: { popularity: { pct: 0.5, raw: 1, signal: 'pg_downloads', as_of: '2026-12-04' } } })],
      { owned: new Map(), now: NOW },
    )
    expect(r.ranked.map((w) => w.text_edition.source_id)).toEqual(['2', '1'])
    expect(r.ranked[1]!.pop).toBeNull()
  })

  it('count×3 미만이면 얕음 + harvest 권장', () => {
    const r = planFromCatalog(req({ count: 3 }), [row('1', {}, { rights: passRights() })], { owned: new Map(), now: NOW })
    expect(r.catalog.shallow).toBe(true)
    expect(r.catalog.advice).toContain('catalog harvest --source')
  })

  it('dedupe 전 같은 작품의 판본은 SE 우선 하나로', () => {
    const r = planFromCatalog(
      req(),
      [row('1', { title: 'Same', author: 'A B' }, { rights: passRights() }), row('se/b', { source: 'standard_ebooks', title: 'Same', author: 'A B' }, { rights: passRights() })],
      { owned: new Map(), now: NOW },
    )
    expect(r.ranked).toHaveLength(1)
    expect(r.ranked[0]!.text_edition.source).toBe('standard_ebooks')
    expect(r.ranked[0]!.other_editions).toHaveLength(1)
  })

  it('그림책 주문은 그림책 소스만', () => {
    const r = planFromCatalog(
      req({ kind: 'picture_book', genres: [], audience: 'child' }),
      [row('1'), row('sw1', { source: 'storyweaver', subjects: [] }, { rights: passRights() })],
      { owned: new Map(), now: NOW },
    )
    expect(r.ranked.map((w) => w.text_edition.source)).toEqual(['storyweaver'])
  })

  it('책마다 라이선스가 다른 소스(gdl)는 curation_meta.license 가 후보 라이선스가 된다', () => {
    const r = planFromCatalog(
      req({ kind: 'picture_book', genres: [], audience: 'child' }),
      [row('g1', { source: 'gdl' as never, subjects: [] }, { rights: passRights(), license: 'CC BY 4.0' } as CatalogCurationMeta)],
      { owned: new Map(), now: NOW },
    )
    expect(r.ranked[0]!.license).toBe('CC BY 4.0')
    expect(r.ranked[0]!.rights.licenseClass).toBe('cc_by')
  })

  it('후보는 commit 이 쓰는 seed_row 와 selection 검증을 그대로 통과', () => {
    const r = planFromCatalog(req(), [row('9', {}, { rights: passRights(1900) })], { owned: new Map(), now: NOW })
    const w = r.ranked[0]!
    expect(w.seed_row).toEqual(toSeedRow(row('9')))
    expect(w.seed_row).not.toHaveProperty('curation_meta')
    const v = validateSelection(
      {
        picks: [
          {
            key: w.key,
            why: 'x',
            rights_basis: { author: 'Author 9', author_death_year: 1900, death_year_source_url: 'https://x', license: w.license, source_url: 'https://x' },
            cautions: [],
          },
        ],
        runners_up: [{ key: 'z', title: 'z', reason: 'z' }],
        overrode_rank: false,
      },
      r,
      NOW,
    )
    expect(v.ok).toBe(true)
  })
})

describe('after 기본값 — 주문 말로(④)', () => {
  it('큐레이션해줘/가져와 → enqueue · 추천해줘/뭐가 있어/골라줘 → candidates_only', () => {
    expect(defaultAfter('판타지 3권 큐레이션해줘')).toBe('enqueue')
    expect(defaultAfter('추리 단편 가져와')).toBe('enqueue')
    expect(defaultAfter('그림책 추천해줘')).toBe('candidates_only')
    expect(defaultAfter('판타지 뭐가 있어?')).toBe('candidates_only')
    expect(defaultAfter('세 권 골라줘')).toBe('candidates_only')
    expect(defaultAfter('골라서 가져와')).toBe('enqueue')
    expect(req({ utterance: '판타지 추천해줘' }).after).toBe('candidates_only')
    expect(req({ utterance: '판타지 추천해줘', after: 'enqueue' }).after).toBe('enqueue')
  })

  it('④ candidates_only 주문은 받지도(fetch) 적재하지도(DB) 않는다', () => {
    const fetchSpy = vi.fn(() => {
      throw new Error('external fetch forbidden')
    })
    vi.stubGlobal('fetch', fetchSpy)
    const rows = [row('1', {}, { rights: passRights() })]
    const frozen = JSON.stringify(rows)
    const r = planFromCatalog(req({ utterance: '판타지 추천해줘' }), rows, { owned: new Map(), now: NOW })
    expect(r.request.after).toBe('candidates_only')
    expect(r.ranked).toHaveLength(1)
    expect(fetchSpy).not.toHaveBeenCalled()
    // 입력 행을 바꾸지 않는다(쓰기 경로 없음 — commit 은 candidates_only 면 DB 연결 전에 끝난다)
    expect(JSON.stringify(rows)).toBe(frozen)
  })
})
