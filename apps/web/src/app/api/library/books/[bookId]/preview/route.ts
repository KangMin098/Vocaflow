// apps/web/src/app/api/library/books/[bookId]/preview/route.ts
import { createHash } from 'node:crypto'
import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { getChapterContent, listChapters } from '@/lib/library/reader-queries'
import { buildParagraphsFromContent } from '@/app/(main)/text/[id]/text-content-helpers'
import { resolveReviewedBookIllustrations } from '@/lib/reader/reviewed-book-illustrations'
import { publicBookSample } from '@/lib/reader/public-book-sample'
import { illustrationStyle } from '@/lib/reader/illustration-preference'
import { bookAttributionFromMetadata } from '@/lib/library/book-attribution'

export const dynamic = 'force-dynamic'

/** The existing public first chapter, through the caller's RLS; no enrollment or private text IDs. */
export async function GET(_request: Request, { params }: { params: { bookId: string } }) {
  const headers = { 'Cache-Control': 'private, no-store' }
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(params.bookId)) return NextResponse.json({ error: '도서를 찾을 수 없어요.' }, { status: 404, headers })
  try {
    const client = await createClient()
    const { data: book, error } = await client.from('library_books').select('id, curation_metadata')
      .eq('id', params.bookId).eq('status', 'published').eq('copyright_safe_in_kr', true).maybeSingle()
    if (error) throw error
    if (!book) return NextResponse.json({ error: '도서를 찾을 수 없어요.' }, { status: 404, headers })
    const [chapters, liveContent] = await Promise.all([listChapters(client, params.bookId), getChapterContent(client, params.bookId, 1)])
    // A named, bundled public sample is a separate edition, not a privileged read around RLS.
    const content = liveContent ?? publicBookSample(params.bookId)
    const edition = liveContent ? 'library' : content ? 'public-sample' : 'unavailable'
    const pages = content ? resolveReviewedBookIllustrations(params.bookId, 1, content.content,
      createHash('sha256').update(content.content).digest('hex'), buildParagraphsFromContent(content.content, content.paragraph_offsets), illustrationStyle(book.curation_metadata), book.curation_metadata) : []
    const attribution = bookAttributionFromMetadata(book.curation_metadata)
    return NextResponse.json({ chapters, content, pages, edition, ...(attribution ? { attribution } : {}) }, { headers })
  } catch {
    return NextResponse.json({ error: '미리보기를 불러오지 못했어요.' }, { status: 503, headers })
  }
}
