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
  it('사이트·표본 확인만으로 새 항목을 통과시키지 않으며 미국 발행연도 미상은 kr_only다', () => {
    const pd = row({ source: 'roy_glashan', published_year: null, curation_meta: { license: 'Public domain', license_evidence: 'checked on sample page' } })
    expect(computeCatalogRights(pd, NOW_2026).verdict).toBe('hold')
    expect(computeCatalogRights({ ...pd, curation_meta: { license: 'Public domain' } }, NOW_2026)).toMatchObject({ verdict: 'pass', us: 'unknown', territory: 'kr_only' })
    expect(computeCatalogRights(row({ published_year: null }), NOW_2026)).toMatchObject({ verdict: 'pass', us: 'free', territory: 'global' })
  })
  it('발견용 색인의 매체 기본 라이선스는 항목별 확인을 대신하지 않는다', () => {
    const wire = row({ source: 'open_newswire', curation_meta: { license: 'CC BY 4.0' } })
    expect(computeCatalogRights(wire, NOW_2026)).toMatchObject({ verdict: 'hold', reasons: expect.arrayContaining([expect.stringContaining('발견용 색인')]) })
    expect(computeCatalogRights({ ...wire, curation_meta: { ...wire.curation_meta, item_license_verified: true } }, NOW_2026).verdict).toBe('pass')
    for (const source of ['backrooms_wiki', 'wanderers_library']) {
      const wiki = { ...wire, source, curation_meta: { license: 'CC BY-SA 3.0' } }
      expect(computeCatalogRights(wiki, NOW_2026).verdict).toBe('hold')
      expect(computeCatalogRights({ ...wiki, curation_meta: { ...wiki.curation_meta, item_license_verified: true } }, NOW_2026)).toMatchObject({ verdict: 'pass', share_alike: true })
    }
  })
  it('본국 확인 보류 사유는 기본 판정이 이미 보류일 때도 남고 보호 중 거절은 유지한다', () => {
    const held = row({ source: 'hathitrust', author_death_year: null, published_year: 1955, curation_meta: { license: 'Public domain (US)', rights_hold_reason: '본국 미확인' } })
    expect(computeCatalogRights(held, NOW_2026).reasons).toContain('본국 미확인')
    expect(computeCatalogRights({ ...held, author_death_year: 2000 }, NOW_2026).verdict).toBe('reject')
  })
  it('⑫ 수확기 표지 — rights_hold_reason 은 pass 를 hold 로, us_not_renewed 는 1931+ 미국 작품을 통과시킨다', () => {
    const cc = row({ source: 'pepper_carrot', source_id: 'ep01', author: 'David Revoy', author_death_year: null, curation_meta: { license: 'CC BY 4.0', rights_hold_reason: '표시 형식 미지원' } })
    const held = computeCatalogRights(cc, NOW_2026)
    expect(held.verdict).toBe('hold')
    expect(held.reasons).toContain('표시 형식 미지원')
    const ht = (meta: Record<string, unknown>) =>
      row({ source: 'hathitrust', source_id: 'x', author: 'Some Writer', author_death_year: 1990, published_year: 1950, curation_meta: { license: 'Public domain (US, HathiTrust pdus)', origin_country: 'US', ...meta } })
    expect(computeCatalogRights(ht({}), NOW_2026).verdict).not.toBe('pass')
    const ok = computeCatalogRights(ht({ us_not_renewed: true }), NOW_2026)
    expect(ok).toMatchObject({ verdict: 'pass', basis: 'origin_expired_us', needs_legal_check: true, takedown_on_request: true })
  })
  it('⑫ 저자 저작권 포기 선언 — pass + 법률 확인 + basis=author_pd_dedication', () => {
    const zh = row({ source: 'zen_habits', source_id: 'a', author: 'Leo Babauta', author_death_year: null, curation_meta: { license: 'Uncopyrighted (author dedication)', author_pd_dedication: 'https://zenhabits.net/uncopyright/' } })
    expect(computeCatalogRights(zh, NOW_2026)).toMatchObject({ verdict: 'pass', basis: 'author_pd_dedication', needs_legal_check: true, territory: 'global' })
    expect(computeCatalogRights({ ...zh, source: 'other' }, NOW_2026).verdict).not.toBe('pass')
    expect(computeCatalogRights({ ...zh, author: 'Guest Writer' }, NOW_2026).verdict).not.toBe('pass')
    expect(computeCatalogRights({ ...zh, curation_meta: { author_pd_dedication: 'https://example.com/' } }, NOW_2026).verdict).toBe('hold')
  })
  it('본문 접근이 막힌 소스(StoryWeaver·Bloom) — CC BY 여도 hold, 접근 보류를 비우면 pass', () => {
    const sw = row({ source: 'storyweaver', source_id: '123', author: 'Pratham Books', author_death_year: null, curation_meta: { license: 'CC-BY-4.0' } })
    const held = computeCatalogRights(sw, NOW_2026)
    expect(held.verdict).toBe('hold')
    expect(held.reasons.join(' ')).toContain('인증')
    expect(computeCatalogRights(sw, NOW_2026, {}).verdict).toBe('pass')
    expect(computeCatalogRights(row({}), NOW_2026).verdict).toBe('pass')
  })
  it('StoryWeaver — 책별 /read 라이선스 검증 행만 접근 보류 해제, NC 라이선스는 검증돼도 pass 아님', () => {
    const verified = row({ source: 'storyweaver', source_id: '9', author: 'Pratham Books', author_death_year: null, curation_meta: { license: 'CC BY 4.0', item_license_verified: true } })
    expect(computeCatalogRights(verified, NOW_2026).verdict).toBe('pass')
    expect(computeCatalogRights({ ...verified, curation_meta: { license: 'CC BY 4.0', item_license_verified: false } }, NOW_2026).verdict).toBe('hold')
    expect(computeCatalogRights({ ...verified, curation_meta: { license: 'CC BY-NC 4.0', item_license_verified: true } }, NOW_2026).verdict).not.toBe('pass')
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

  it('사망연도 모름 보류는 필명·공동 / 단체 / 확인 불가로 사유를 나눈다(⑩)', () => {
    const house = computeCatalogRights(row({ author: 'Carolyn Keene', author_death_year: null }), NOW_2026)
    expect(house.reasons.join()).toContain('사망연도 모름 — 필명·공동 저자')
    const org = computeCatalogRights(row({ author: 'The Spanish Child Welfare Association', author_death_year: null }), NOW_2026)
    expect(org.reasons.join()).toContain('— 단체 저자')
    const plain = computeCatalogRights(row({ author: 'Molly Thynne', author_death_year: null }), NOW_2026)
    expect(plain.reasons.join()).toContain('— 확인 불가')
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
    // ⑧: 미국 보호 중이어도 한국 PD 면 kr_only 로 통과
    expect(computeCatalogRights(r, NOW_2026)).toMatchObject({ verdict: 'pass', us: 'restricted', territory: 'kr_only' })
    expect(computeCatalogRights(r, NOW_2027)).toMatchObject({ us: 'free', territory: 'global' })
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

  it('CC BY-SA 소스는 조건부 pass(⑧), CC BY 는 pass, 책마다 다른 소스는 hold', () => {
    expect(computeCatalogRights(row({ source: 'wikibooks', author_death_year: null }), NOW_2026)).toMatchObject({ verdict: 'pass', share_alike: true })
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

describe('⑧ 2축 판정(한국 + 본국)', () => {
  const NOW = new Date('2026-12-05T00:00:00Z')
  const fp = (over: Partial<CatalogRightsRow>) =>
    computeCatalogRights(
      {
        source: 'faded_page',
        source_id: 'x',
        author: 'George Orwell',
        author_death_year: 1950,
        published_year: 1945,
        source_url: 'https://www.fadedpage.com/showbook.php?pid=1',
        curation_meta: { license: 'Public Domain in Canada', origin_country: 'GB' },
        ...over,
      },
      NOW,
    )

  it('한국 PD·미국 보호 → kr_only 로 통과', () => {
    const r = fp({})
    expect(r).toMatchObject({ verdict: 'pass', territory: 'kr_only', kr_status: 'pd', us_status: 'protected', basis: 'kr_death_rule', needs_legal_check: false })
  })

  it('사망 ≥1963 은 reject (본국이 미국 아니면 본국 규칙 없음)', () => {
    const r = fp({ author: 'C. S. Lewis', author_death_year: 1963, published_year: 1950 })
    expect(r.verdict).toBe('reject')
    expect(r.territory).toBeNull()
  })

  it('Faded Page 번역자 기여자 → 번역서로 보고 번역자 사망연도 미상이면 hold', () => {
    const r = fp({
      author: 'Romain Rolland',
      author_death_year: 1944,
      published_year: 1913,
      curation_meta: { license: 'Public Domain in Canada', faded_page_contributors: [{ role: 'Translator', name: 'Cannan, Gilbert' }] },
    })
    expect(r.verdict).toBe('hold')
    expect(r.translator_death_year).toBeNull()
    expect(r.reasons.join(' ')).toMatch(/번역자\(Cannan, Gilbert\) 사망연도 모름/)
  })

  it('거절 사유 첫 줄은 한국 기준(사망연도) · 미국 보호 + 한국 미상은 reject 가 아니라 hold', () => {
    const r = fp({ author: 'Aldous Huxley', author_death_year: 1963, published_year: 1950 })
    expect(r.reasons[0]).toMatch(/^한국: 저자 사망 1963/)
    expect(r.reasons.some((x) => x.startsWith('미국:'))).toBe(true)
    const u = fp({ author: 'Someone', author_death_year: null, published_year: 1950 })
    expect(u).toMatchObject({ verdict: 'hold', kr_status: 'unknown', us_status: 'protected' })
    expect(u.reasons[0]).toMatch(/^한국: 저자\(Someone\) 사망연도 모름/)
  })

  it('본국 미국 + PG 갱신 누락 → 사망연도 무관 pass · 법률 확인 · 요청 시 내림', () => {
    const r = computeCatalogRights(
      {
        source: 'gutenberg',
        source_id: '1',
        author: 'Robert Sheckley',
        author_death_year: 2005,
        published_year: 1956,
        source_url: null,
        curation_meta: {
          origin_country: 'US',
          pg_copyright_note: 'Extensive research did not uncover any evidence that the U.S. copyright on this publication was renewed.',
        },
      },
      NOW,
    )
    expect(r).toMatchObject({ verdict: 'pass', territory: 'global', kr_status: 'pd', us_status: 'pd', basis: 'origin_expired_us', needs_legal_check: true, takedown_on_request: true })
  })

  it('갱신 누락 문구가 없으면 1956 미국 작품은 막힌다', () => {
    const r = computeCatalogRights(
      { source: 'gutenberg', source_id: '2', author: 'X', author_death_year: 2005, published_year: 1956, source_url: null, curation_meta: { origin_country: 'US' } },
      NOW,
    )
    expect(r.verdict).toBe('reject')
  })

  it('CC BY-SA → pass + share_alike · NC/ND reject · 미국 정부물 hold · 항목 라이선스 없음 hold', () => {
    const base = { source: 'scp_wiki', source_id: 's', author: 'a', author_death_year: null, published_year: 2015, source_url: null }
    expect(computeCatalogRights({ ...base, curation_meta: { license: 'CC BY-SA 3.0' } }, NOW)).toMatchObject({ verdict: 'pass', share_alike: true, kr_status: 'licensed' })
    expect(computeCatalogRights({ ...base, curation_meta: { license: 'CC BY-ND 4.0' } }, NOW).verdict).toBe('reject')
    expect(computeCatalogRights({ ...base, curation_meta: { license: 'US Government work' } }, NOW)).toMatchObject({ verdict: 'hold', basis: 'us_government_work' })
    expect(computeCatalogRights({ ...base, curation_meta: {} }, NOW).verdict).toBe('hold')
  })

  it('삽화가 사망 ≥1963 → illustrations_excluded (본문은 통과)', () => {
    const r = fp({ curation_meta: { license: 'Public Domain in Canada', illustrators: [{ name: 'E. H. Shepard', death_year: 1976 }] } })
    expect(r.verdict).toBe('pass')
    expect(r.illustrations_excluded).toBe(true)
  })
})
