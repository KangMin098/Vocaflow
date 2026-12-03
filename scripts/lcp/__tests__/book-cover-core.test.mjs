// scripts/lcp/__tests__/book-cover-core.test.mjs
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { COVER_POLICY, REVIEW_CRITERIA, coverEvidence, coverRequest, coverProgress, hash, reviewCover } from '../book-cover-core.mjs'

const book = { id: 'book-a', title: '813', author: 'Maurice Leblanc', status: 'published', source: 'standard_ebooks', source_id: '813',
  category_tags: ['mystery'], curation_metadata: { genre_norm: '추리', synopsis_ko: '누명을 벗으려는 뤼팽' } }
const request = coverRequest(book)
const review = { id: book.id, evidence_sha256: request.evidence_sha256, policy: COVER_POLICY,
  generator: 'built-in image_gen', prompt: 'A yellow photographic mystery cover', medium: 'photography', palette: 'yellow black',
  composition: 'giant title with mysterious key', hook: 'Who set this trap?', review_note: 'Full cover and thumbnail inspected',
  image_sha256: hash('image bytes'), checks: Object.fromEntries(REVIEW_CRITERIA.map(key => [key, true])) }

test('new metadata requires a new cover review; unrelated progress does not', () => {
  assert.notEqual(coverEvidence({ ...book, curation_metadata: { ...book.curation_metadata, synopsis_ko: '다른 내용' } }), request.evidence_sha256)
  assert.equal(coverEvidence({ ...book, updated_at: 'later', lexical_coverage: { 4: 99 } }), request.evidence_sha256)
  assert.notEqual(coverEvidence({ ...book, author: 'Other author' }), request.evidence_sha256)
})
test('unreviewed criteria and wrong book/image evidence cannot be accepted', () => {
  assert.equal(reviewCover(request, review), review)
  for (const criterion of REVIEW_CRITERIA) {
    assert.throws(() => reviewCover(request, { ...review, checks: { ...review.checks, [criterion]: false } }))
  }
  assert.throws(() => reviewCover(request, { ...review, id: 'another-book' }))
  assert.throws(() => reviewCover(request, { ...review, evidence_sha256: 'old' }))
  assert.throws(() => reviewCover(request, { ...review, image_sha256: 'not-a-hash' }))
  assert.throws(() => reviewCover(request, { ...review, generator: 'placeholder' }))
})
test('exporting a request never counts as generating an asset; old pilots do not count', () => {
  assert.equal(coverProgress([request], []).completed, 0)
  assert.equal(coverProgress([request], [{ id: book.id, title: book.title }]).completed, 0)
  assert.equal(coverProgress([request], [{ ...review, title: book.title }]).completed, 1)
  assert.equal(coverProgress([request], [{ ...review, title: 'another-title' }]).completed, 0)
  assert.equal(coverProgress([request], [{ ...review, title: book.title, evidence_sha256: 'old' }]).pending.length, 1)
})
