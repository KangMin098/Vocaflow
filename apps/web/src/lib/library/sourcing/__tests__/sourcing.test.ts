// apps/web/src/lib/library/sourcing/__tests__/sourcing.test.ts
import { describe, expect, it } from 'vitest'

import type { FetchBatchResult, SeedRow, SourceFetcher } from '../../seed-fetchers/types'
import { runPlan, seTranslators } from '../plan'
import { normalizeSourcingRequest, type SourcingRequest } from '../request'
import { classifyLicense, krFreeByDeath, rightsVerdict, usLastPdPublicationYear } from '../rights'
import { combinedScore, percentiles } from '../score'
import { validateSelection, type SelectionFile } from '../selection'
import { authorSurname, normalizeWorkTitle, workKey } from '../work-key'

const NOW = new Date('2026-12-04T00:00:00Z')
const STRICT = { market: ['KR', 'US'] as Array<'KR' | 'US'>, commercial: true, derivatives: true, allowShareAlike: false }
const pd = (deathYear: number | null, extra: Partial<Parameters<typeof rightsVerdict>[0]> = {}) =>
  rightsVerdict(
    { license: 'PD-US', author: { name: 'A', deathYear }, translated: false, translators: [], publishedYear: 1900, ...extra },
    STRICT,
    NOW,
  )
const cc = (license: string, rights = STRICT) =>
  rightsVerdict({ license, author: { name: 'A', deathYear: null }, translated: null, translators: [], publishedYear: null }, rights, NOW)

describe('rightsVerdict — §5.2 판정표', () => {
  it('미국 발행연도 미상은 PD를 추정하지 않고 한국 전용을 명시 허용할 때만 통과한다', () => {
    expect(pd(1900, { publishedYear: null })).toMatchObject({ us: 'unknown', verdict: 'hold' })
    const input = { license: 'PD-US', author: { name: 'A', deathYear: 1900 }, translated: false, translators: [], publishedYear: null }
    expect(rightsVerdict(input, { ...STRICT, allowKrOnly: true }, NOW)).toMatchObject({ us: 'unknown', verdict: 'pass', territory: 'kr_only' })
    expect(rightsVerdict(input, { ...STRICT, market: ['US'] }, NOW).verdict).toBe('hold')
  })
  it('공유저작물 + 사망 ≤ 1962 → pass', () => {
    const v = pd(1962)
    expect(v).toMatchObject({ kr: 'free', us: 'free', verdict: 'pass' })
  })
  it('공유저작물 + 사망 1963 이후 → KR restricted → reject', () => {
    expect(pd(1963)).toMatchObject({ kr: 'restricted', verdict: 'reject' })
    expect(pd(1970).reasons.join()).toContain('사후 70년')
  })
  it('KR 을 market 에서 빼면 1963 이후 사망도 pass', () => {
    const v = rightsVerdict(
      { license: 'PD-US', author: { name: 'A', deathYear: 1970 }, translated: false, translators: [], publishedYear: 1900 },
      { ...STRICT, market: ['US'] },
      NOW,
    )
    expect(v.verdict).toBe('pass')
  })
  it('사망연도 모름 → hold', () => {
    expect(pd(null)).toMatchObject({ kr: 'unknown', verdict: 'hold' })
  })
  it('번역서 — 번역자 사망연도도 같은 규칙, 불명이면 hold', () => {
    expect(pd(1900, { translated: true, translators: [] }).verdict).toBe('hold')
    expect(pd(1900, { translated: true, translators: [{ name: 'T', deathYear: 1980 }] }).verdict).toBe('reject')
    expect(pd(1900, { translated: true, translators: [{ name: 'T', deathYear: 1950 }] }).verdict).toBe('pass')
  })
  it('삽화 — 본문만 쓰면 무관, 삽화를 쓰면 삽화가 확인', () => {
    const ill = [{ name: 'I', deathYear: 1990 }]
    expect(pd(1900, { illustrators: ill }).verdict).toBe('pass')
    expect(pd(1900, { illustrators: ill, useIllustrations: true }).verdict).toBe('reject')
  })
  it('CC BY / CC0 → pass + attribution', () => {
    expect(cc('CC BY 4.0')).toMatchObject({ verdict: 'pass', licenseClass: 'cc_by' })
    expect(cc('CC BY 4.0').attribution).toContain('CC BY 4.0')
    expect(cc('CC0-1.0')).toMatchObject({ verdict: 'pass', licenseClass: 'cc0' })
  })
  it('CC BY-SA → 기본 hold, 허용 시 pass', () => {
    expect(cc('CC BY-SA 3.0').verdict).toBe('hold')
    expect(cc('CC BY-SA 3.0', { ...STRICT, allowShareAlike: true }).verdict).toBe('pass')
  })
  it('CC BY-NC → 상업 요청이면 reject, 아니면 pass', () => {
    expect(cc('CC BY-NC 4.0').verdict).toBe('reject')
    expect(cc('CC BY-NC 4.0', { ...STRICT, commercial: false }).verdict).toBe('pass')
  })
  it('CC *-ND → 변경 요청이면 reject', () => {
    expect(cc('CC BY-ND 4.0').verdict).toBe('reject')
    expect(cc('CC BY-ND 4.0', { ...STRICT, derivatives: false }).verdict).toBe('pass')
  })
  it('라이선스 표기 없음 → reject', () => {
    expect(cc('').verdict).toBe('reject')
    expect(rightsVerdict({ license: null, author: null, translated: null, translators: [], publishedYear: null }, STRICT, NOW).verdict).toBe('reject')
  })
  it('띄어 쓴 NC·ND·SA 표기도 잡는다(ASB 2707)', () => {
    expect(classifyLicense('Creative Commons: Attribution-Non Commercial 3.0')).toBe('cc_nc')
    expect(classifyLicense('Creative Commons: Attribution-No Derivatives 4.0')).toBe('cc_nd')
    expect(classifyLicense('Creative Commons: Attribution-Share Alike 4.0')).toBe('cc_by_sa')
    expect(classifyLicense('Creative Commons: Attribution 4.0')).toBe('cc_by')
  })
  it('SE 편집분 CC0 + 본문 PD 는 PD 로 판정', () => {
    expect(classifyLicense('PD; Standard Ebooks editorial contributions CC0 1.0 Universal')).toBe('pd')
  })
})

describe('연도 경계 — 주입한 now', () => {
  it('한국: 1963 사망은 2033 까지 보호, 2034 부터 자유', () => {
    expect(krFreeByDeath(1963, new Date('2033-12-31T00:00:00Z'))).toBe('restricted')
    expect(krFreeByDeath(1963, new Date('2034-01-01T00:00:00Z'))).toBe('free')
    expect(krFreeByDeath(1962, new Date('2000-01-01T00:00:00Z'))).toBe('free')
  })
  it('미국: 2026 → 1930 발표작까지, 2027 → 1931', () => {
    expect(usLastPdPublicationYear(new Date('2026-01-01T00:00:00Z'))).toBe(1930)
    expect(usLastPdPublicationYear(new Date('2027-01-01T00:00:00Z'))).toBe(1931)
    expect(pd(1900, { publishedYear: 1931 })).toMatchObject({ us: 'restricted', verdict: 'reject' })
    expect(pd(1900, { publishedYear: 1930 }).verdict).toBe('pass')
  })
})

describe('작품 키', () => {
  it('부제·관사·판 표기·저자 표기 차이를 묶는다', () => {
    expect(normalizeWorkTitle('The Wonderful Wizard of Oz: Illustrated Edition')).toBe('wonderful wizard of oz')
    expect(authorSurname('Baum, L. Frank (Lyman Frank)')).toBe('baum')
    expect(authorSurname('L. Frank Baum')).toBe('baum')
    expect(workKey('The Lost World', 'Arthur Conan Doyle')).toBe(workKey('Lost World (Unabridged)', 'Doyle, Arthur Conan'))
  })
  it('SE 3단 경로는 번역자 표기', () => {
    expect(seTranslators({ source: 'standard_ebooks', source_id: 'a-n-afanasyev/russian-folktales/leonard-a-magnus' })).toEqual([
      { name: 'Leonard A Magnus', death_year: null },
    ])
    expect(seTranslators({ source: 'standard_ebooks', source_id: 'e-nesbit/five-children-and-it' })).toEqual([])
  })
})

describe('점수', () => {
  it('백분위 0–1, 동률은 같은 값, null 유지', () => {
    expect(percentiles([10, 30, 20, null])).toEqual([0, 1, 0.5, null])
    expect(percentiles([5, 5])).toEqual([0.5, 0.5])
  })
  it('rank 별 가중 — 인기 신호 없으면 0', () => {
    expect(combinedScore(1, 0, 'popularity')).toBe(0.7)
    expect(combinedScore(1, 0, 'fit')).toBe(0.3)
    expect(combinedScore(null, 1, 'popularity')).toBe(0.3)
  })
})

describe('요청 명세', () => {
  it('기본값을 채우고 닫힌 목록 밖은 오류', () => {
    const ok = normalizeSourcingRequest({ utterance: 'x', genres: ['fantasy'] }, ['gutenberg'])
    expect(ok.ok && ok.request).toMatchObject({ audience: 'teen', count: 3, rank: 'popularity', after: 'enqueue' })
    const bad = normalizeSourcingRequest({ utterance: 'x', genres: ['dragons' as never], count: 99 }, ['gutenberg'])
    expect(bad.ok).toBe(false)
  })

  it('괴담·한국 SCP·옛날 만화 표지를 요청 형태에 고정한다', () => {
    const horror = normalizeSourcingRequest({ utterance: '무서운 이야기 추천해줘', kind: 'book', genres: ['fantasy'] }, ['scp_wiki'])
    expect(horror.ok && horror.request).toMatchObject({ kind: 'short_story', genres: ['horror'] })
    const ko = normalizeSourcingRequest({ utterance: '한국 SCP 추천해줘', genres: ['science'] }, ['scp_int'])
    expect(ko.ok && ko.request).toMatchObject({ kind: 'short_story', genres: ['horror'], originBranch: 'ko' })
    const comic = normalizeSourcingRequest({ utterance: '옛날 만화 추천해줘' }, ['digital_comic_museum'])
    expect(comic.ok && comic.request).toMatchObject({ kind: 'comic', genres: [] })
  })
})

function row(over: Partial<SeedRow>): SeedRow {
  return {
    source: 'standard_ebooks',
    source_id: 'x/y',
    title: 'T',
    author: 'A B',
    author_birth_year: null,
    author_death_year: 1900,
    language: 'en',
    genre: 'fantasy',
    subjects: ['fantasy'],
    popularity_rank: 1,
    cover_url: null,
    source_url: null,
    published_year: null,
    word_count: null,
    ...over,
  }
}
const fetcherOf = (rows: SeedRow[]): SourceFetcher => ({
  fetchBatch: async (): Promise<FetchBatchResult> => ({ source: rows[0]!.source, total_available: rows.length, fetched: rows, next_offset: null }),
  getOptions: () => ({ sorts: [], genres: [], advanced: [], maxBatch: 50 }),
})
const req = (): SourcingRequest => {
  const n = normalizeSourcingRequest({ utterance: 'x', genres: ['fantasy'] }, ['standard_ebooks', 'gutenberg', 'pressbooks'])
  if (!n.ok) throw new Error('req')
  return n.request
}

describe('runPlan', () => {
  it('소스 하나가 타임아웃이어도 나머지로 진행하고 보고에 적는다(§9-5)', async () => {
    const hang: SourceFetcher = { fetchBatch: () => new Promise(() => {}), getOptions: fetcherOf([row({})]).getOptions }
    const r = await runPlan(req(), {
      fetchers: { standard_ebooks: fetcherOf([row({ source_id: 'a/b', title: 'Book One' })]), gutenberg: hang },
      owned: new Map(),
      now: NOW,
      timeoutMs: 20,
    })
    expect(r.sources.find((s) => s.source === 'gutenberg')).toMatchObject({ status: 'error' })
    expect(r.sources.find((s) => s.source === 'pressbooks')).toBeUndefined()
    expect(r.ranked.map((w) => w.title)).toEqual(['Book One'])
  })
  it('판본 묶기(SE 우선)·기존 보유 제외·권리 탈락 집계', async () => {
    const r = await runPlan(req(), {
      fetchers: {
        standard_ebooks: fetcherOf([
          row({ source_id: 'a/lost', title: 'The Lost World', author: 'Arthur Conan Doyle', popularity_rank: 2 }),
          row({ source_id: 'a/owned', title: 'Owned Book', author: 'X Y', popularity_rank: 1 }),
          row({ source_id: 'a/late', title: 'Late', author: 'L M', author_death_year: 1980, popularity_rank: 3 }),
        ]),
        gutenberg: fetcherOf([
          row({ source: 'gutenberg', source_id: '139', title: 'The Lost World', author: 'Doyle, Arthur Conan', popularity_rank: 9000, translators: [] }),
        ]),
      },
      owned: new Map([[workKey('Owned Book', 'X Y'), 'library_books:published']]),
      now: NOW,
    })
    expect(r.ranked).toHaveLength(1)
    expect(r.ranked[0]!.text_edition.source).toBe('standard_ebooks')
    expect(r.ranked[0]!.other_editions.map((e) => e.source)).toEqual(['gutenberg'])
    expect(r.already_owned.map((o) => o.title)).toEqual(['Owned Book'])
    expect(r.rejected.total).toBe(1)
  })
})

describe('validateSelection', () => {
  it('사망연도 근거·차점작·순위 뒤집기 표기를 요구한다', async () => {
    const plan = await runPlan(req(), {
      fetchers: { standard_ebooks: fetcherOf([row({ source_id: 'a/one', title: 'One', popularity_rank: 1 }), row({ source_id: 'a/two', title: 'Two', popularity_rank: 2 })]) },
      owned: new Map(),
      now: NOW,
    })
    plan.request.count = 1
    const pick = (key: string, death: number) => ({
      key,
      why: 'w',
      rights_basis: { author: 'A B', author_death_year: death, death_year_source_url: 'https://www.wikidata.org/wiki/Q1', license: 'PD-US', source_url: 'https://x' },
      cautions: [],
    })
    const base: SelectionFile = { picks: [pick(workKey('Two', 'A B'), 1900)], runners_up: [{ key: 'k', title: 'One', reason: 'r' }], overrode_rank: false }
    expect(validateSelection(base, plan, NOW).ok).toBe(false) // 순위 뒤집었는데 표기 없음
    expect(validateSelection({ ...base, overrode_rank: true, override_reason: '이유' }, plan, NOW).ok).toBe(true)
    expect(validateSelection({ ...base, picks: [pick(workKey('One', 'A B'), 1970)] }, plan, NOW).ok).toBe(false) // KR 보호 중
  })
})
