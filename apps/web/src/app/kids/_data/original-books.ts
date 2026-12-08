// apps/web/src/app/kids/_data/original-books.ts
import 'server-only'
import { createAdminClient } from '@/lib/supabase/admin'
import { projectPlayOriginalBook, type PlayOriginalBook } from '@/lib/play-content/original-books'

/**
 * 도서 파이프라인에서 발행(status='published')한 아이용(age_band='kids') StoryWeaver 원작 그림책.
 * 발행 하나로 everyEN 도서관과 Play 「원작 그림책」에 함께 나온다 — 별도 저장·복사 없음(조회 때 투영).
 * 출처 표기(publication_attribution)와 보관 삽화가 없는 책은 내보내지 않는다.
 */
export async function loadPlayOriginalBooks(): Promise<PlayOriginalBook[]> {
  try {
    const db = createAdminClient()
    const { data, error } = await db
      .from('library_books')
      .select('id,title,license,illustrations,curation_metadata')
      .eq('source', 'storyweaver')
      .eq('status', 'published')
      .eq('age_band', 'kids')
      .order('published_at', { ascending: false })
      .limit(60)
    if (error) return []
    return (data ?? []).flatMap((row) => {
      const book = projectPlayOriginalBook(row as never)
      return book ? [book] : []
    })
  } catch {
    return []
  }
}
