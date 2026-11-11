// packages/library-pipeline/src/rights/translation-rights.test.ts
import { describe, expect, it } from 'vitest'

import { classifyTranslationRights, isKnownNonEnglishAuthor, translationRightsStatus } from './translation-rights'
import { parseRdfTranslators } from '../ingest/gutenberg'

const NOW = 2026

describe('classifyTranslationRights', () => {
  it('영어 원작은 original', () => {
    const r = classifyTranslationRights(
      { source: 'gutenberg', source_id: '1342', author: 'Austen, Jane', language: 'en', raw_header: 'Title: Pride and Prejudice\nAuthor: Jane Austen\n' },
      NOW,
    )
    expect(r).toEqual({ status: 'original', signals: [], verified_by: null })
  })

  it('SE 번역 — 번역자 사망연도가 보호기간을 넘으면 verified', () => {
    const r = classifyTranslationRights(
      { source: 'standard_ebooks', source_id: 'leo-tolstoy/anna-karenina/constance-garnett', author: 'Leo Tolstoy', language: 'en', translators: ['Constance Garnett'], translator_death_year: 1946 },
      NOW,
    )
    expect(r.status).toBe('translation_verified')
    expect(r.verified_by).toBe('translator_death_year')
    expect(r.signals).toContain('standard_ebooks_contributor_slug')
  })

  it('SE 번역 — 번역자 이름만 있고 사망연도·사람 기록이 없으면 unverified', () => {
    expect(
      translationRightsStatus({ source: 'standard_ebooks', source_id: 'leo-tolstoy/anna-karenina/constance-garnett', author: 'Leo Tolstoy' }, NOW),
    ).toBe('translation_unverified')
  })

  it('SE 세 번째 조각이 삽화가(Through the Looking-Glass · John Tenniel)면 영어 원작은 original', () => {
    const r = classifyTranslationRights(
      { source: 'standard_ebooks', source_id: 'lewis-carroll/through-the-looking-glass/john-tenniel', author: 'Lewis Carroll', language: 'en' },
      NOW,
    )
    expect(r).toEqual({ status: 'original', signals: [], verified_by: null })
  })

  it('SE 삽화가 메타(illustrators)로 확인된 조각만 뺀다 — 역할 미상 조각은 번역 신호로 남는다', () => {
    const base = { source: 'standard_ebooks', source_id: 'some-author/some-book/jane-doe', author: 'Some Author', language: 'en' }
    expect(translationRightsStatus({ ...base, illustrators: ['Jane Doe'] }, NOW)).toBe('original')
    expect(translationRightsStatus(base, NOW)).toBe('translation_unverified')
  })

  it('비영어 원작은 삽화가 조각을 빼도 저자 신호로 unverified', () => {
    expect(
      translationRightsStatus({ source: 'standard_ebooks', source_id: 'jules-verne/x/john-tenniel', author: 'Jules Verne', language: 'en' }, NOW),
    ).toBe('translation_unverified')
  })

  it('번역자 사후 70년 미경과면 unverified', () => {
    expect(translationRightsStatus({ translators: ['X'], translator_death_year: 1960 }, NOW)).toBe('translation_unverified')
  })

  it('Gutenberg 번역 — 번역자 미상(#1259 Twenty Years After)이면 unverified', () => {
    const r = classifyTranslationRights({ source: 'gutenberg', source_id: '1259', author: 'Dumas, Alexandre', language: 'en' }, NOW)
    expect(r.status).toBe('translation_unverified')
    expect(r.signals).toEqual(['known_non_english_author'])
  })

  it('Gutenberg 헤더의 Translator 줄도 번역 신호', () => {
    const r = classifyTranslationRights({ source: 'gutenberg', author: 'Someone Unknown', raw_header: 'Title: X\r\nTranslator: Jane Doe\r\n' }, NOW)
    expect(r.signals).toEqual(['gutenberg_header_translator'])
  })

  it('원작 언어 ≠ 본문 언어도 번역 신호', () => {
    expect(translationRightsStatus({ language: 'en', original_language: 'fr' }, NOW)).toBe('translation_unverified')
    expect(translationRightsStatus({ language: 'en-US', original_language: 'en' }, NOW)).toBe('original')
  })

  it('사람 기록(curation_metadata.translation_rights.status=verified)이면 verified', () => {
    const r = classifyTranslationRights(
      { author: 'Alexandre Dumas', curation_metadata: { translation_rights: { status: 'verified', translator: 'X' } } },
      NOW,
    )
    expect(r).toMatchObject({ status: 'translation_verified', verified_by: 'human_record' })
    expect(translationRightsStatus({ author: 'Alexandre Dumas', curation_metadata: { translation_rights: { status: 'pending' } } }, NOW)).toBe(
      'translation_unverified',
    )
  })

  it('저자 이름 매칭은 단일어 키를 부분 일치시키지 않는다', () => {
    expect(isKnownNonEnglishAuthor('Homer')).toBe(true)
    expect(isKnownNonEnglishAuthor('Winslow Homer Smith')).toBe(false)
    expect(isKnownNonEnglishAuthor('Tolstoy, Leo, graf')).toBe(false)
    expect(isKnownNonEnglishAuthor('Tolstoy, Leo')).toBe(true)
  })
})

describe('parseRdfTranslators', () => {
  it('marcrel:trl 블록의 이름만 모은다', () => {
    const rdf = `<dcterms:creator><pgterms:agent><pgterms:name>Dumas, Alexandre</pgterms:name></pgterms:agent></dcterms:creator>
<marcrel:trl><pgterms:agent rdf:about="x"><pgterms:name>Wormeley, Katharine Prescott</pgterms:name></pgterms:agent></marcrel:trl>`
    expect(parseRdfTranslators(rdf)).toEqual(['Wormeley, Katharine Prescott'])
    expect(parseRdfTranslators('<dcterms:creator/>')).toEqual([])
  })
})
