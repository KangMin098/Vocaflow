// apps/web/src/lib/library/withdrawn-queries.ts
// 회수된 도서의 다음 행동 — 같은 수준의 발행 도서(읽기 전용). RLS 가 발행 · 국내 안전 도서만 보여 준다.
// 추천은 보조 정보다: 실패하면 null(「추천을 불러오지 못함」), 결과 없음은 [] 로 구분한다.

import type { SupabaseClient } from '@supabase/supabase-js'
import { isReadingDoneStatus } from '@/lib/library/reading-lifecycle'
import { summarizeWithdrawnBook, type OwnChapterRow, type WithdrawnBookSummary } from '@/lib/library/withdrawn'

export interface SimilarBook {
  id: string
  title: string
  author: string | null
  cefrBand: string | null
}

export async function fetchSimilarPublishedBooks(
  client: SupabaseClient,
  cefrLevel: string | null,
  limit = 3,
): Promise<SimilarBook[] | null> {
  try {
    let q = client
      .from('library_books')
      .select('id, title, author, cefr_band')
      .eq('status', 'published')
      .eq('copyright_safe_in_kr', true)
    if (cefrLevel) q = q.eq('cefr_band', cefrLevel)
    const { data, error } = await q.order('title', { ascending: true }).limit(limit)
    if (error || !data) return null
    return (data as Array<{ id: string; title: string; author: string | null; cefr_band: string | null }>).map((b) => ({
      id: b.id,
      title: b.title,
      author: b.author,
      cefrBand: b.cefr_band,
    }))
  } catch {
    return null
  }
}

/** 원본이 보이지 않고 내 행이 있으면 요약, 아니면 null(오류 · 발행 중 · 미등록 모두 기존 흐름) */
export async function findWithdrawnBook(
  client: SupabaseClient,
  userId: string,
  bookId: string,
): Promise<WithdrawnBookSummary | null> {
  try {
    const book = await client.from('library_books').select('id').eq('id', bookId).maybeSingle()
    if (book.error || book.data) return null
    const own = await client
      .from('texts')
      .select('title, chapter_idx, status, updated_at, cefr_level')
      .eq('user_id', userId)
      .eq('library_book_id', bookId)
    if (own.error || !own.data) return null
    return summarizeWithdrawnBook(bookId, own.data as OwnChapterRow[], isReadingDoneStatus)
  } catch {
    return null
  }
}

