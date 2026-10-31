// apps/web/src/lib/learner/__tests__/reviewed-article-evidence.test.ts
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

import { reviewedArticleEvidence, uniqueReviewedQuotes } from '../reviewed-article-evidence'

const ARTICLE = '9c168596-028f-4517-a2f1-e97c942590a9'
const ITEMS = ['ee5a3e66-ee79-489f-b639-5a74c9b97a71', '417b9e52-a732-40ab-ab07-973c14455533']
const sql = readFileSync(resolve(process.cwd(), '../../supabase/migrations/20261028115511_grass_r0_apply_v3.sql'), 'utf8')
const match = sql.match(/'ee5a3e66-ee79-489f-b639-5a74c9b97a71'::uuid, 'title', '((?:[^']|'')*)'::jsonb/)!
const passage: string = JSON.parse(match[1].replaceAll("''", "'")).passage

describe('reviewed Grass evidence is exact revision-bound post-grade annotation data', () => {
  it('uses the approved migration passage bytes, not draft quotes or copied answer keys', () => {
    expect(passage.length).toBe(1527)
    expect(Buffer.byteLength(passage, 'utf8')).toBe(1549)
    expect(createHash('sha256').update(passage, 'utf8').digest('hex')).toBe('91334324b439f35af83519e93a7d11231b9113cf3865b84937321d641735c3b1')
  })
  it.each(ITEMS)('annotates only the reviewed item %s with both distinct supporting slices', item => {
    const result = reviewedArticleEvidence(ARTICLE, item, passage)!
    expect(result).toEqual({ itemId: item, passageSha256: '91334324b439f35af83519e93a7d11231b9113cf3865b84937321d641735c3b1', passage, quotes: [passage.slice(474, 615), passage.slice(1127, 1248)] })
    for (const quote of result.quotes) expect(passage.indexOf(quote)).toBe(passage.lastIndexOf(quote))
  })
  it.each([passage + ' ', 'X' + passage.slice(1), passage.replace('Springtime is', 'Springtime  is'), passage.slice(1), '', null])('drift or absent passage never receives optional data', text => {
    expect(reviewedArticleEvidence(ARTICLE, ITEMS[0], text)).toBeUndefined()
  })
  it.each([
    ['267ef969-2a3a-4dc9-b6b7-a85246df543f', ITEMS[0]],
    [ARTICLE, 'b69f287f-7d20-4770-8b88-8dfe0050ad0f'],
    [null, ITEMS[0]], [ARTICLE, null],
  ])('wrong or absent identities %j/%j are unaffected', (article, item) => {
    expect(reviewedArticleEvidence(article, item, passage)).toBeUndefined()
  })
  it('returns fresh optional data and does not change the passage or registry after caller mutation', () => {
    const first = reviewedArticleEvidence(ARTICLE, ITEMS[0], passage)!
    first.quotes[0] = 'changed by caller'
    expect(reviewedArticleEvidence(ARTICLE, ITEMS[0], passage)?.quotes[0]).toBe(passage.slice(474, 615))
  })
})

describe('UTF16 supporting span safety', () => {
  it('accepts exact nonempty unique slices', () => {
    expect(uniqueReviewedQuotes('alpha beta gamma', [[0, 5], [6, 10]])).toEqual(['alpha', 'beta'])
  })
  it.each([
    [[-1, 5], [6, 10]], [[0, 99], [6, 10]], [[2, 2], [6, 10]], [[4, 3], [6, 10]],
    [[0.5, 5], [6, 10]], [[0, Number.NaN], [6, 10]], [[0, Number.MAX_SAFE_INTEGER + 1], [6, 10]],
    [[0, 5], [0, 5]], [[5, 6], [6, 10]],
  ])('rejects invalid, repeated or blank source spans: %j', (first, second) => {
    expect(uniqueReviewedQuotes('alpha beta gamma', [first as [number, number], second as [number, number]])).toBeUndefined()
  })
  it('rejects repeated source quotes, including overlapping occurrences', () => {
    expect(uniqueReviewedQuotes('alpha beta alpha', [[0, 5], [6, 10]])).toBeUndefined()
    expect(uniqueReviewedQuotes('aaaa beta', [[0, 2], [5, 9]])).toBeUndefined()
  })
  it('does not turn malformed or incomplete span metadata into a partial reference set', () => {
    for (const spans of [null, [], [[0, 5]], [[0, 5], null], [[0, 5, 6], [6, 10]]]) {
      expect(uniqueReviewedQuotes('alpha beta gamma', spans as never)).toBeUndefined()
    }
  })
})
