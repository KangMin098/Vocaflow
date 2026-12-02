// packages/library-pipeline/src/ingest/reviewed-local.ts
import { createHash } from 'node:crypto'
import type { ChapterSegment, RawBook } from '../types'
import { normalizeBook } from '../normalize'
import { computeParagraphOffsets, computeSentenceOffsets, countWords } from '../segment/offset-calculator'

export interface ReviewedLocalBookInput {
  workId: string
  title: string
  author?: string
  translators?: string[]
  authorBirthYear?: number
  authorDeathYear?: number
  language: string
  license: string
  sourceUrl: string
  fetchedAt: Date
  body: string
  bodySha256: string
  provenance: {
    provider: string
    providerSourceId: string
    rawSha256?: string
    rawSources?: { sourceUrl: string; rawSha256: string; fetchedAt: string }[]
  }
  units: {
    key: string
    title: string
    start: number
    end: number
    pages: { id: string; start: number; end: number; sourceSha256: string }[]
  }[]
}

const sha = (text: string) => createHash('sha256').update(text, 'utf8').digest('hex')
const hashPattern = /^[a-f0-9]{64}$/
function requireValue(value: unknown, message: string): asserts value {
  if (!value) throw new Error(`Reviewed local book: ${message}`)
}
function isBoundary(text: string, at: number) {
  const before = text.charCodeAt(at - 1), after = text.charCodeAt(at)
  return !(before >= 0xd800 && before <= 0xdbff && after >= 0xdc00 && after <= 0xdfff)
}

/** Pure, already-acquired work input. It never fetches its anthology, writes DB rows or publishes. */
export function prepareReviewedLocalBook(input: ReviewedLocalBookInput) {
  requireValue(/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(input.workId), 'invalid work identity')
  requireValue(input.title.trim() && input.language.trim() && input.license.trim(), 'missing bibliography')
  requireValue(hashPattern.test(input.bodySha256) && sha(input.body) === input.bodySha256, 'source hash mismatch')
  const sourceList = input.provenance.rawSources
  requireValue(input.provenance.rawSha256 ? hashPattern.test(input.provenance.rawSha256) : sourceList && sourceList.length > 0, 'missing acquired-source hash')
  if (sourceList) {
    requireValue(sourceList.length > 0 && new Set(sourceList.map(source => source.sourceUrl)).size === sourceList.length, 'duplicate or empty acquired sources')
    for (const source of sourceList) requireValue(/^https?:\/\//.test(source.sourceUrl) && hashPattern.test(source.rawSha256) && Number.isFinite(Date.parse(source.fetchedAt)), 'invalid acquired source receipt')
    requireValue(Math.max(...sourceList.map(source => Date.parse(source.fetchedAt))) === input.fetchedAt.getTime(), 'whole-work acquisition time must match its last acquired source')
  }
  requireValue(input.provenance.provider.trim() && input.provenance.providerSourceId.trim(), 'missing parent provenance')
  requireValue(/^https?:\/\//.test(input.sourceUrl), 'invalid source URL')
  requireValue(Number.isFinite(input.fetchedAt.getTime()), 'invalid acquisition time')
  requireValue(input.units.length > 0, 'missing reviewed reading units')
  const raw: RawBook = {
    source: 'manual',
    source_id: `reviewed-local:${input.workId}:${input.bodySha256}`,
    source_url: input.sourceUrl,
    title: input.title,
    author: input.author,
    author_birth_year: input.authorBirthYear,
    author_death_year: input.authorDeathYear,
    translators: input.translators,
    language: input.language,
    license: input.license,
    raw_content: input.body,
    fetched_at: input.fetchedAt,
  }
  const normalized = normalizeBook(raw)
  let previousUnitEnd = 0
  const ids = new Set<string>()
  const pageIds = new Set<string>()
  const mappings: { id: string; chapterIdx: number; start: number; end: number; originalStart: number; originalEnd: number; sourceHash: string }[] = []
  const chapters: ChapterSegment[] = input.units.map((unit, index) => {
    requireValue(unit.key && !ids.has(unit.key), 'duplicate reading unit')
    ids.add(unit.key)
    requireValue(Number.isInteger(unit.start) && Number.isInteger(unit.end) && unit.start >= previousUnitEnd && unit.start < unit.end && unit.end <= input.body.length, 'invalid unit range')
    requireValue(isBoundary(input.body, unit.start) && isBoundary(input.body, unit.end), 'unit splits a Unicode character')
    requireValue(!input.body.slice(previousUnitEnd, unit.start).trim(), 'prose omitted between units')
    previousUnitEnd = unit.end
    const content = normalizeBook({ ...raw, raw_content: input.body.slice(unit.start, unit.end) }).body
    requireValue(content.length > 0 && unit.pages.length > 0, 'empty reading unit')
    const chapterIdx = index + 1
    let previousSourceEnd = unit.start, previousEnd = 0
    for (const page of unit.pages) {
      requireValue(page.id && !pageIds.has(page.id), 'duplicate page')
      pageIds.add(page.id)
      requireValue(Number.isInteger(page.start) && Number.isInteger(page.end) && page.start >= previousSourceEnd && page.start < page.end && page.end <= unit.end, 'invalid page range')
      requireValue(isBoundary(input.body, page.start) && isBoundary(input.body, page.end), 'page splits a Unicode character')
      requireValue(!input.body.slice(previousSourceEnd, page.start).trim(), 'prose omitted between pages')
      const original = input.body.slice(page.start, page.end)
      requireValue(sha(original) === page.sourceSha256, 'page hash mismatch')
      const fragment = normalizeBook({ ...raw, raw_content: original }).body
      const start = content.indexOf(fragment, previousEnd)
      requireValue(fragment.length > 0 && start >= previousEnd && !content.slice(previousEnd, start).trim(), 'page normalization changes the text boundary')
      const end = start + fragment.length
      mappings.push({ id: page.id, chapterIdx, start, end, originalStart: page.start, originalEnd: page.end, sourceHash: sha(content) })
      previousSourceEnd = page.end; previousEnd = end
    }
    requireValue(!input.body.slice(previousSourceEnd, unit.end).trim() && !content.slice(previousEnd).trim(), 'prose omitted at unit end')
    return { chapter_idx: chapterIdx, chapter_title: unit.title, content, word_count: countWords(content), paragraph_offsets: computeParagraphOffsets(content), sentence_offsets: computeSentenceOffsets(content) }
  })
  requireValue(!input.body.slice(previousUnitEnd).trim(), 'prose omitted at book end')
  requireValue(chapters.map(chapter => chapter.content).join('\n\n') === normalized.body, 'reviewed units do not reproduce normalized whole work')
  return {
    raw, normalized, chapters, pages: mappings,
    provenance: { ...input.provenance, selectedWorkSha256: input.bodySha256 },
    database: { bookId: null, state: 'NOT_REGISTERED' as const },
    publication: 'NOT_APPLIED' as const,
  }
}
