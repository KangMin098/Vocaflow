// apps/web/src/lib/learner/reviewed-article-evidence.ts
// Revision-bound supporting examples, not an evidence-choice answer key or a callable server action.
import 'server-only'

import { createHash } from 'node:crypto'

import type { DcpGradeOk } from './dcp'

const ARTICLE_ID = '9c168596-028f-4517-a2f1-e97c942590a9'
const ITEM_IDS = new Set(['ee5a3e66-ee79-489f-b639-5a74c9b97a71', '417b9e52-a732-40ab-ab07-973c14455533'])
const PASSAGE_SHA256 = '91334324b439f35af83519e93a7d11231b9113cf3865b84937321d641735c3b1'
const SPANS = [[474, 615], [1127, 1248]] as const

/** Exact UTF16/end-exclusive slices must be bounded, distinct, nonblank and unique at the declared positions. */
export function uniqueReviewedQuotes(passage: string, spans: readonly (readonly [number, number])[]): string[] | undefined {
  if (typeof passage !== 'string' || !Array.isArray(spans) || spans.length !== 2) return undefined
  const quotes: string[] = []
  for (const span of spans) {
    if (!Array.isArray(span) || span.length !== 2) return undefined
    const [start, end] = span
    if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start < 0 || end <= start || end > passage.length) return undefined
    const quote = passage.slice(start, end)
    if (!quote.trim() || passage.indexOf(quote) !== start || passage.lastIndexOf(quote) !== start) return undefined
    quotes.push(quote)
  }
  return new Set(quotes).size === 2 ? quotes : undefined
}

/** No fetching or normalization: only the exact current, already loaded candidate passage may be annotated. */
export function reviewedArticleEvidence(articleId: unknown, itemId: unknown, passage: unknown): DcpGradeOk['reviewedEvidence'] {
  if (typeof articleId !== 'string' || articleId.toLowerCase() !== ARTICLE_ID || typeof itemId !== 'string' || !ITEM_IDS.has(itemId.toLowerCase()) || typeof passage !== 'string') return undefined
  if (createHash('sha256').update(passage, 'utf8').digest('hex') !== PASSAGE_SHA256) return undefined
  const quotes = uniqueReviewedQuotes(passage, SPANS)
  return quotes ? { itemId, passageSha256: PASSAGE_SHA256, passage, quotes } : undefined
}
