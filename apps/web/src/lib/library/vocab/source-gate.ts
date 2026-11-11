// apps/web/src/lib/library/vocab/source-gate.ts
//
// **원천 게시 게이트 — service-role 경로 전용.**
// RLS("read published")는 library_book/library_article 파생 세트를 원천이 게시(published)이고
// copyright_safe_in_kr 일 때만 보여 준다. service-role 은 RLS 를 건너뛰므로, 학습자에게 내려 주는
// 서버 경로는 같은 조건을 여기서 다시 확인한다. 원천을 확인할 수 없으면 닫는다(fail-closed).

export interface DerivedSetRow {
  category?: string | null
  curation_query?: Record<string, unknown> | null
}

type SourceTable = 'library_books' | 'library_articles'

interface SourceQueryClient {
  from(table: string): {
    select(cols: string): {
      eq(col: string, val: string): {
        maybeSingle(): PromiseLike<{ data: unknown; error: unknown }>
      }
    }
  }
}

const SOURCE: Record<string, { table: SourceTable; key: string }> = {
  library_book: { table: 'library_books', key: 'book_id' },
  library_article: { table: 'library_articles', key: 'article_id' },
}

/** 파생 세트의 원천이 학습자에게 보일 수 있으면 true. 파생 세트가 아니면 항상 true. */
export async function isDerivedSetSourceServable(
  db: SourceQueryClient,
  row: DerivedSetRow,
): Promise<boolean> {
  const src = row.category ? SOURCE[row.category] : undefined
  if (!src) return true
  const id = row.curation_query?.[src.key]
  if (typeof id !== 'string' || id.length === 0) return false
  const { data, error } = await db
    .from(src.table)
    .select('status, copyright_safe_in_kr')
    .eq('id', id)
    .maybeSingle()
  if (error || !data) return false
  const d = data as { status?: string | null; copyright_safe_in_kr?: boolean | null }
  return d.status === 'published' && d.copyright_safe_in_kr === true
}
