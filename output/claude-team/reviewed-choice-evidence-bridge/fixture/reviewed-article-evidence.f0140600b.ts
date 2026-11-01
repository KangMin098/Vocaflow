// apps/web/src/lib/learner/reviewed-article-evidence.ts
// Revision-bound supporting examples, not an evidence-choice answer key or a callable server action.
import 'server-only'

import { createHash } from 'node:crypto'

import type { DcpGradeOk } from './dcp'

interface ReviewedDescriptor {
  articleId: string
  passageSha256: string
  spans: readonly (readonly [number, number])[]
}

const GRASS: ReviewedDescriptor = {
  articleId: '9c168596-028f-4517-a2f1-e97c942590a9',
  passageSha256: '91334324b439f35af83519e93a7d11231b9113cf3865b84937321d641735c3b1',
  spans: [[474, 615], [1127, 1248]],
}
const LINCOLN: ReviewedDescriptor = {
  articleId: '267ef969-2a3a-4dc9-b6b7-a85246df543f',
  passageSha256: '780700b24cbb375bbf809cedac71ab31126c93afe2ea9f40ed7f2968c3d59b2a',
  spans: [[289, 343], [748, 832]],
}
const SPREAD_THIN: ReviewedDescriptor = {
  articleId: '9eb7e569-b9de-40ab-b45d-5e4eb1a77626',
  passageSha256: 'e24ba5a765e25ff6b8ce8dfa727de80be185b22a10364511080c526fe975a2a7',
  spans: [[423, 568], [712, 846]],
}
// DishUp shares one article, but its two items carry different passages, so each passage keeps its own descriptor.
const DISHUP_BLANK: ReviewedDescriptor = {
  articleId: '62fd54db-ce5d-479a-b897-f0732c0da664',
  passageSha256: '99e4ccc6a796aff23b3f43612ff23e8874fa3a695d2b2df2ee5f1bdea1ace03a',
  spans: [[395, 434], [557, 619]],
}
const DISHUP_CONTENT_MATCH: ReviewedDescriptor = {
  articleId: '62fd54db-ce5d-479a-b897-f0732c0da664',
  passageSha256: '559abaea8877e4358ef8d461caadf809d60b472c52ad3e2c08c80c3e3a8388eb',
  spans: [[435, 495], [524, 580]],
}
const DESCRIPTORS = new Map<string, ReviewedDescriptor>([
  ['ee5a3e66-ee79-489f-b639-5a74c9b97a71', GRASS],
  ['417b9e52-a732-40ab-ab07-973c14455533', GRASS],
  ['b69f287f-7d20-4770-8b88-8dfe0050ad0f', LINCOLN],
  ['b72011b0-91e1-46bc-bf35-d2ef20f1aaea', LINCOLN],
  ['f236272e-e139-4a08-af64-dad4e59b76f5', SPREAD_THIN],
  ['6c9cc335-bbdc-4bd4-b1d4-465ce41ae6b7', DISHUP_BLANK],
  ['f48c06f0-fa00-4a1c-bd95-256836c0f2d7', DISHUP_CONTENT_MATCH],
])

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
  if (typeof articleId !== 'string' || typeof itemId !== 'string' || typeof passage !== 'string') return undefined
  const descriptor = DESCRIPTORS.get(itemId.toLowerCase())
  if (!descriptor || articleId.toLowerCase() !== descriptor.articleId) return undefined
  if (createHash('sha256').update(passage, 'utf8').digest('hex') !== descriptor.passageSha256) return undefined
  const quotes = uniqueReviewedQuotes(passage, descriptor.spans)
  return quotes ? { itemId, passageSha256: descriptor.passageSha256, passage, quotes } : undefined
}
