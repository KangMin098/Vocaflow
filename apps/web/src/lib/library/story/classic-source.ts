// apps/web/src/lib/library/story/classic-source.ts
import 'server-only'
import { createHash } from 'node:crypto'
import type { SupabaseClient } from '@supabase/supabase-js'
import { buildParagraphsFromContent } from '@/app/(main)/text/[id]/text-content-helpers'
import { illustrationStyle } from '@/lib/reader/illustration-preference'
import { publicSourceHref } from '@/lib/reader/public-source-href'
import { resolveReviewedBookIllustrations, reviewedIllustratedChapterEdges } from '@/lib/reader/reviewed-book-illustrations'
import { pagedSelect, pagedSelectIn } from '@/lib/supabase/paged-select'
import { bookAttributionFromMetadata } from '../book-attribution'
import { applyBookCatalogGate } from '../publish-gate'

export interface ClassicChapter {
  chapterIndex: number
  title: string | null
  sourceUrl: string | null
  sourceHash: string
  paragraphs: string[]
}

/** 원문 단락은 장 표식을 제외하고 장별 0부터 시작, 끝 단락도 포함한다. */
export interface ClassicIllustration {
  chapterIndex: number
  pageNumber: number
  startParagraph: number
  endParagraph: number
  clueParagraph: number
  imageBase: string
  imageUrl: string
  alt: string
  imagePosition: string
}

export interface ClassicSource {
  bookId: string
  title: string
  author: string | null
  source: string
  sourceId: string | null
  sourceUrl: string | null
  license: string | null
  attribution: string | null
  sourceHash: string
  chapters: ClassicChapter[]
  illustrations: ClassicIllustration[]
}

interface Master {
  chapter_idx: number
  chapter_title: string | null
  source_href: string | null
  content_hash: string
  paragraph_offsets: number[] | null
}

const sha = (text: string) => createHash('sha256').update(text).digest('hex')

function sourceLink(raw: unknown) {
  const href = publicSourceHref(raw)
  if (!href) return null
  const u = new URL(href)
  if (u.username || u.password || [...u.searchParams.keys()].some(k => /token|key|secret|signature|auth/i.test(k))) return null
  return href
}

// Reader 문장 재조합은 연속 공백을 잃는다. 원문을 직접 잘라 삽화의 문장 ID와 같은 순서로 연결한다.
function paragraphsOf(content: string, offsets: number[]) {
  if (!offsets.length) {
    const blocks = content.split(/\n{2,}/).map(p => p.trim()).filter(Boolean)
    return blocks.length > 1 ? blocks : content.split(/\n+/).map(p => p.trim()).filter(Boolean)
  }
  if (offsets[0] !== 0 || offsets.some((n, i) => !Number.isSafeInteger(n) || n >= content.length || (i > 0 && n <= offsets[i - 1]!))) {
    throw new Error('원문 단락 위치를 확인할 수 없습니다.')
  }
  return offsets.map((start, i) => content.slice(start, offsets[i + 1]).trim()).filter(Boolean)
}

/** requireAdmin을 통과한 호출자 또는 확인된 로컬 내보내기에서만 사용. 그림은 원서 대조용이며 재발행 권한이 아니다. */
export async function loadClassicSource(client: SupabaseClient, bookId: string): Promise<ClassicSource> {
  if (!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(bookId)) throw new Error('도서 ID를 확인하세요.')
  const { data: book, error } = await applyBookCatalogGate(client.from('library_books')
    .select('id, title, author, source, source_id, source_url, license, chapter_count, curation_metadata')
    .eq('id', bookId).eq('language', 'en')).maybeSingle()
  if (error || !book) throw new Error('공개된 영어 원서를 찾을 수 없습니다.')
  const masters = await pagedSelect<Master>((from, to) => client.from('library_chapters_master')
    .select('chapter_idx, chapter_title, source_href, content_hash, paragraph_offsets')
    .eq('library_book_id', book.id).order('chapter_idx').range(from, to), '원서 목차')
  if (!masters.length || masters.length !== book.chapter_count || masters.some((row, i) =>
    row.chapter_idx !== i + 1 || !/^[a-f0-9]{64}$/.test(row.content_hash))) throw new Error('원서 목차가 불완전합니다.')
  const chunks = await pagedSelectIn<{ hash: string; content: string }>([...new Set(masters.map(row => row.content_hash))],
    (ids, from, to) => client.from('content_chunks').select('hash, content').in('hash', ids).order('hash').range(from, to), '원서 본문')
  const texts = new Map(chunks.map(row => [row.hash, row.content]))
  const metadata = book.curation_metadata
  const attribution = bookAttributionFromMetadata(metadata)
  const style = illustrationStyle(metadata)
  const reviewed = new Map(reviewedIllustratedChapterEdges(book.id, style).map(edge => [edge.chapterIdx, edge]))
  const illustrations: ClassicIllustration[] = []
  const chapters = masters.map(row => {
    const chapterIndex = row.chapter_idx
    const content = texts.get(row.content_hash)
    if (!content?.trim() || sha(content) !== row.content_hash) throw new Error('원서 본문이 누락되었거나 변경되었습니다.')
    const offsets = row.paragraph_offsets ?? []
    const paragraphs = paragraphsOf(content, offsets)
    const reader = buildParagraphsFromContent(content, offsets)
    const marker = reader[0]?.chapterMarker
    if (marker) paragraphs.shift()
    if (!paragraphs.length || paragraphs.length !== reader.length - Number(Boolean(marker))) throw new Error('원서 단락이 일치하지 않습니다.')
    const indices = new Map<number, number>()
    reader.filter(p => !p.chapterMarker).forEach((p, i) => p.sentences.forEach(s => indices.set(s.id, i)))
    const pages = resolveReviewedBookIllustrations(book.id, chapterIndex, content, row.content_hash, reader, style, metadata)
    const edge = reviewed.get(chapterIndex)
    if (edge && (pages.length !== edge.last - edge.first + 1 || pages.some((p, i) => p.number !== edge.first + i))) {
      throw new Error('검수된 삽화와 원서 본문의 연결이 불완전합니다.')
    }
    for (const page of pages) {
      if (page.imageBase === null) continue // 검수자가 명시적으로 그림을 보류한 텍스트 전용 면
      const startParagraph = indices.get(page.firstSentence.id)
      const endParagraph = indices.get(page.lastSentence.id)
      const clueParagraph = indices.get(page.clueSentenceId)
      if (!page.imageBase || startParagraph === undefined || endParagraph === undefined || clueParagraph === undefined ||
        clueParagraph < startParagraph || clueParagraph > endParagraph) throw new Error('삽화의 근거 단락을 확인할 수 없습니다.')
      illustrations.push({
        chapterIndex, pageNumber: page.number, startParagraph, endParagraph, clueParagraph,
        imageBase: page.imageBase, imageUrl: `${page.imageBase}-720.webp`, alt: page.alt, imagePosition: page.imagePosition,
      })
    }
    return { chapterIndex, title: row.chapter_title, sourceUrl: sourceLink(row.source_href ?? marker?.sourceHref), sourceHash: row.content_hash, paragraphs }
  })
  const source = {
    bookId: book.id, title: book.title, author: book.author, source: book.source, sourceId: book.source_id,
    sourceUrl: sourceLink(book.source_url) ?? attribution?.sources[0]?.url ?? chapters[0]!.sourceUrl,
    license: book.license, attribution: attribution?.credit ?? null, chapters, illustrations,
  }
  return { ...source, sourceHash: sha(JSON.stringify([source, style, attribution, metadata?.rights, metadata?.rights_review, metadata?.reader_illustration_assets])) }
}
