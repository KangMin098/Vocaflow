// apps/web/src/components/book-reading-scenes/dev-fixture.ts
export const ALICE_FIXTURE_BOOK_ID = '082c6916-c69d-4c80-bdd0-8e4015018799'
export const ALICE_FIXTURE_TOKEN = 'alice-gutenberg-11-ch1'
export type FixtureQuery = { preview?: unknown; readingScene?: unknown; readerFixture?: unknown }

/** Server decision only. Archived books and normal public/Auth behavior are unchanged. */
export function isAliceFixtureRequest(bookId: string, query: FixtureQuery | undefined, nodeEnv: string | undefined): boolean {
  return nodeEnv === 'development' && bookId === ALICE_FIXTURE_BOOK_ID &&
    query?.readerFixture === ALICE_FIXTURE_TOKEN && query?.readingScene === '1' && query?.preview === '1'
}

/** Exact raw-file slice, from the Chapter I heading to (excluding) the Chapter II heading. */
export function parseAliceChapterOne(raw: string) {
  if (!raw.includes("Title: Alice's Adventures in Wonderland") || !raw.includes('Author: Lewis Carroll') || !raw.includes('[eBook #11]')) throw Error('Unexpected Alice fixture')
  const firsts = [...raw.matchAll(/^CHAPTER I\.\r?\nDown the Rabbit-Hole[\t ]*\r?$/gm)]
  const seconds = [...raw.matchAll(/^CHAPTER II\.\r?\nThe Pool of Tears[\t ]*\r?$/gm)]
  const first = firsts[0], second = seconds[0]
  if (firsts.length !== 1 || seconds.length !== 1 || !first || !second || first.index! >= second.index!) throw Error('Alice fixture chapter boundaries unavailable')
  const content = raw.slice(first.index!, second.index!)
  const paragraph_offsets = [0]
  for (const gap of content.matchAll(/(?:\r?\n){2,}/g)) {
    const next = gap.index! + gap[0].length
    if (next < content.length) paragraph_offsets.push(next)
  }
  const sentence_offsets = Array.from(new Intl.Segmenter('en', { granularity: 'sentence' }).segment(content), segment => segment.index)
  const word_count = (content.match(/[A-Za-z]+(?:['’\-][A-Za-z]+)*/g) ?? []).length
  return {
    chapter: { chapter_idx: 1, chapter_title: 'Down the Rabbit-Hole', content, word_count, paragraph_offsets, sentence_offsets },
    chapters: [{ chapter_idx: 1, chapter_title: 'Down the Rabbit-Hole', group_label: null, word_count, paragraph_count: paragraph_offsets.length, source_href: 'https://www.gutenberg.org/ebooks/11', chapter_v_level: null }],
    provenance: { kind: 'repository-fixture' as const, ebook: 11, chapter: 1, rawStart: first.index, rawEnd: second.index },
  }
}
