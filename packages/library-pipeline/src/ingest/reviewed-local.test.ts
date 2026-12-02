// packages/library-pipeline/src/ingest/reviewed-local.test.ts
import { createHash } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { prepareReviewedLocalBook, type ReviewedLocalBookInput } from './reviewed-local'
const sha = (text: string) => createHash('sha256').update(text).digest('hex')
function fixture(): ReviewedLocalBookInput {
  const first = 'ACT I\n\nALICE: “Stay here.”\n\n[She closes the door.]'
  const second = 'ACT II\n\nBOB: I will wait.'
  const body = first + '\n\n' + second
  return { workId: 'selected-play', title: 'Selected Play', author: 'Author', language: 'en', license: 'PD', sourceUrl: 'https://example.org/anthology', fetchedAt: new Date('2026-11-29T00:00:00Z'), body, bodySha256: sha(body), provenance: { provider: 'gutenberg', providerSourceId: '41653', rawSha256: sha('the complete anthology') }, units: [
    { key: 'act-1', title: 'ACT I', start: 0, end: first.length, pages: [{ id: '1.1', start: 0, end: first.length, sourceSha256: sha(first) }] },
    { key: 'act-2', title: 'ACT II', start: first.length + 2, end: body.length, pages: [{ id: '2.1', start: first.length + 2, end: body.length, sourceSha256: sha(second) }] },
  ] }
}
describe('reviewed local complete-work input', () => {
  it('keeps distinct works from one anthology separate without remote ingestion or publication', () => {
    const first = prepareReviewedLocalBook(fixture())
    const second = prepareReviewedLocalBook({ ...fixture(), workId: 'another-play' })
    expect(first.raw.source).toBe('manual')
    expect(first.raw.source_id).not.toBe(second.raw.source_id)
    expect(first.provenance.providerSourceId).toBe('41653')
    expect(first.database).toEqual({ bookId: null, state: 'NOT_REGISTERED' })
    expect(first.publication).toBe('NOT_APPLIED')
    expect(first.chapters.map(chapter => chapter.chapter_title)).toEqual(['ACT I', 'ACT II'])
    expect(first.normalized.body).toContain('[She closes the door.]')
    expect(first.normalized.body).toContain('ALICE: "Stay here."')
    for (const page of first.pages) expect(first.chapters[page.chapterIdx - 1]!.content.slice(page.start, page.end)).not.toBe('')
  })
  it('rejects a stale complete-source hash', () => {
    expect(() => prepareReviewedLocalBook({ ...fixture(), body: fixture().body + 'Added ending.' })).toThrow('source hash mismatch')
  })
  it('preserves separately acquired original tales without inventing one HTTP source hash', () => {
    const input = fixture()
    input.provenance = { provider: 'scp_wiki', providerSourceId: 'original-two-tales', rawSources: [
      { sourceUrl: 'https://example.org/tale-one', rawSha256: sha('first raw HTTP body'), fetchedAt: '2026-11-28T23:59:00Z' },
      { sourceUrl: 'https://example.org/tale-two', rawSha256: sha('second raw HTTP body'), fetchedAt: '2026-11-29T00:00:00Z' },
    ] }
    const result = prepareReviewedLocalBook(input)
    expect(result.provenance.rawSha256).toBeUndefined()
    expect(result.provenance.rawSources).toEqual(input.provenance.rawSources)
    expect(result.raw.fetched_at).toEqual(input.fetchedAt)
  })
  it('rejects a missing individual receipt hash and a falsely early collection acquisition time', () => {
    const input = fixture()
    input.provenance = { provider: 'scp_wiki', providerSourceId: 'two-tales', rawSources: [{ sourceUrl: 'https://example.org/tale', rawSha256: '', fetchedAt: '2026-11-30T00:00:00Z' }] }
    expect(() => prepareReviewedLocalBook(input)).toThrow('invalid acquired source receipt')
    input.provenance.rawSources![0]!.rawSha256 = sha('raw body')
    expect(() => prepareReviewedLocalBook(input)).toThrow('last acquired source')
  })
  it('rejects omitted stage directions between reviewed units', () => {
    const input = fixture(); input.units[0]!.end -= 27
    expect(() => prepareReviewedLocalBook(input)).toThrow()
  })
  it('rejects a page whose hash belongs to a different source span', () => {
    const input = fixture(); input.units[0]!.pages[0]!.sourceSha256 = sha('different page')
    expect(() => prepareReviewedLocalBook(input)).toThrow('page hash mismatch')
  })
  it('rejects pages that omit the end of a complete work', () => {
    const input = fixture(); const page = input.units[1]!.pages[0]!; page.end -= 5; page.sourceSha256 = sha(input.body.slice(page.start, page.end))
    expect(() => prepareReviewedLocalBook(input)).toThrow('prose omitted at unit end')
  })
  it('rejects splitting a surrogate pair even when the supplied page hash matches that slice', () => {
    const input = fixture(); input.body = 'A😀B'; input.bodySha256 = sha(input.body)
    input.units = [{ key: 'one', title: 'One', start: 0, end: 4, pages: [{ id: 'one', start: 0, end: 2, sourceSha256: sha(input.body.slice(0, 2)) }] }]
    expect(() => prepareReviewedLocalBook(input)).toThrow('Unicode character')
  })
})
