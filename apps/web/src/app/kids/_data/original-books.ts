// apps/web/src/app/kids/_data/original-books.ts
import 'server-only'
import { createAdminClient } from '@/lib/supabase/admin'
import { ARCHIVED_IMAGE_SOURCES } from '@/lib/library/picture-book-assets'
import { projectPlayOriginalBook, type PlayOriginalBook } from '@/lib/play-content/original-books'

/**
 * 도서 파이프라인에서 발행(status='published')한 원작 그림책 — 쪽 그림을 보관하는 원천 5곳(ARCHIVED_IMAGE_SOURCES:
 * StoryWeaver · Let's Read · African Storybook · GDL · Book Dash). 아동 플랫폼이라 연령 판정 없이 모두.
 * 2026-12-14: StoryWeaver 만 읽어 Play 슬레이트 63권이 한 권도 안 보이던 결함을 고쳤다.
 * 발행 하나로 everyEN 도서관과 Play 「원작 그림책」에 함께 나온다 — 별도 저장·복사 없음(조회 때 투영).
 * 출처 표기(publication_attribution)와 보관 삽화가 없는 책은 내보내지 않는다.
 */
export async function loadPlayOriginalBooks(): Promise<PlayOriginalBook[]> {
  try {
    const db = createAdminClient()
    const { data, error } = await db
      .from('library_books')
      .select('id,title,source,license,illustrations,curation_metadata')
      .in('source', [...ARCHIVED_IMAGE_SOURCES])
      .eq('status', 'published')
      .order('published_at', { ascending: false })
      .limit(300)
    if (error) return []
    return (data ?? []).flatMap((row) => {
      const book = projectPlayOriginalBook(row as never)
      return book ? [book] : []
    })
  } catch {
    return []
  }
}
