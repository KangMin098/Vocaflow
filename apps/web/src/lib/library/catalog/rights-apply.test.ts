// apps/web/src/lib/library/catalog/rights-apply.test.ts
import { describe, expect, it } from 'vitest'

import { applyCatalogRights, computeCatalogRights, type CatalogRightsRow } from './rights-apply'

const NOW_2026 = new Date('2026-12-04T00:00:00Z')
const NOW_2027 = new Date('2027-01-01T00:00:00Z')

function row(p: Partial<CatalogRightsRow>): CatalogRightsRow {
  return {
    source: 'standard_ebooks',
    source_id: 'jane-austen/emma',
    author: 'Jane Austen',
    author_death_year: 1817,
    published_year: null,
    source_url: 'https://standardebooks.org/ebooks/jane-austen/emma',
    curation_meta: { themes: ['love'] },
    ...p,
  }
}

describe('computeCatalogRights', () => {
  it('본문 접근이 막힌 소스(StoryWeaver·Bloom) — CC BY 여도 hold, 접근 보류를 비우면 pass', () => {
    const sw = row({ source: 'storyweaver', source_id: '123', author: 'Pratham Books', author_death_year: null, curation_meta: { license: 'CC-BY-4.0' } })
    const held = computeCatalogRights(sw, NOW_2026)
    expect(held.verdict).toBe('hold')
    expect(held.reasons.join(' ')).toContain('인증')
    expect(computeCatalogRights(sw, NOW_2026, {}).verdict).toBe('pass')
    expect(computeCatalogRights(row({}), NOW_2026).verdict).toBe('pass')
  })
  it('PD 원작 · 저자 1962 이전 사망 → pass', () => {
    const r = computeCatalogRights(row({}), NOW_2026)
    expect(r).toMatchObject({ us: 'free', kr: 'free', verdict: 'pass', author_death_year: 1817 })
    expect(r.translator_death_year).toBeUndefined()
    expect(r.decided_at).toBe(NOW_2026.toISOString())
  })

  it('번역자 자리의 출판사(법인)는 공표연도로 판정 — SE 는 1930 상한, 사람 번역자는 그대로 hold', () => {
    const tr = (name: string) => ({
      death_year_evidence: { version: 1, author: { name: 'Anton Chekhov', death_year: 1904, persons: [] }, translators: [{ name, death_year: null, evidence: [] }] },
    })
    const corp = computeCatalogRights(row({ author: 'Anton Chekhov', author_death_year: 1904, source_id: 'anton-chekhov/x/chapman-and-hall', curation_meta: tr('Chapman And Hall') as never }), NOW_2026)
    expect(corp.verdict).toBe('pass')
    expect(corp.translator_death_year).toBe(1930)
    const person = computeCatalogRights(row({ author: 'Anton Chekhov', author_death_year: 1904, source_id: 'anton-chekhov/x/john-smith', curation_meta: tr('John Smith') as never }), NOW_2026)
    expect(person.verdict).toBe('hold')
  })

  it('사망연도 모름 → hold(사유 포함)', () => {
    const r = computeCatalogRights(row({ author_death_year: null }), NOW_2026)
    expect(r.verdict).toBe('hold')
    expect(r.reasons.join()).toContain('사망연도 모름')
  })

  it('한국 경계 — 1963 사망은 2034 부터 자유 · 1962 이전 사망은 연장 비소급', () => {
    const d1963 = row({ author: 'X', source_id: 'x/y', author_death_year: 1963 })
    expect(computeCatalogRights(d1963, new Date('2033-12-31T00:00:00Z')).kr).toBe('restricted')
    expect(computeCatalogRights(d1963, new Date('2034-01-01T00:00:00Z')).kr).toBe('free')
    const d1956 = row({ author: 'X', source_id: 'x/y', author_death_year: 1956 })
    expect(computeCatalogRights(d1956, NOW_2026).verdict).toBe('pass')
  })

  it('미국 발표 경계 — 2026 은 1930 까지, 2027 은 1931 까지', () => {
    const r = row({ published_year: 1931 })
    expect(computeCatalogRights(r, NOW_2026).verdict).toBe('reject')
    expect(computeCatalogRights(r, NOW_2027).us).toBe('free')
  })

  it('SE 번역서 — 근거 없는 번역자는 hold, 근거의 사망연도로 pass', () => {
    const base = row({ source_id: 'leo-tolstoy/anna-karenina/constance-garnett', author: 'Leo Tolstoy', author_death_year: 1910 })
    const held = computeCatalogRights(base, NOW_2026)
    expect(held.verdict).toBe('hold')
    expect(held.translator_death_year).toBeNull()
    const ok = computeCatalogRights(
      {
        ...base,
        curation_meta: {
          death_year_evidence: {
            translators: [{ name: 'Constance Garnett', death_year: 1946, evidence: ['https://www.wikidata.org/wiki/Q123'] }],
          },
        },
      },
      NOW_2026,
    )
    expect(ok).toMatchObject({ verdict: 'pass', translator_death_year: 1946 })
    expect(ok.evidence_urls).toContain('https://www.wikidata.org/wiki/Q123')
  })

  it('CC BY-SA 소스는 hold, CC BY 는 pass, 책마다 다른 소스는 hold', () => {
    expect(computeCatalogRights(row({ source: 'wikibooks', author_death_year: null }), NOW_2026).verdict).toBe('hold')
    expect(computeCatalogRights(row({ source: 'storyweaver', author_death_year: null }), NOW_2026, {}).verdict).toBe('pass')
    const pb = computeCatalogRights(row({ source: 'pressbooks' }), NOW_2026)
    expect(pb.verdict).toBe('hold')
    expect(computeCatalogRights(row({ source: 'pressbooks', curation_meta: { license: 'CC BY-NC 4.0' } }), NOW_2026).verdict).toBe('reject')
  })
})

describe('applyCatalogRights', () => {
  it('decided_at 만 다르면 변경 없음(null) · 다르면 rights 키만 바꾼다', () => {
    const first = computeCatalogRights(row({}), NOW_2026)
    const meta = applyCatalogRights({ themes: ['love'] }, first)!
    expect(meta).toEqual({ themes: ['love'], rights: first })
    expect(applyCatalogRights(meta, computeCatalogRights(row({}), NOW_2027))).toBeNull()
    const changed = applyCatalogRights(meta, computeCatalogRights(row({ author_death_year: null }), NOW_2027))!
    expect(changed.themes).toEqual(['love'])
    expect(changed.rights?.verdict).toBe('hold')
  })
})
