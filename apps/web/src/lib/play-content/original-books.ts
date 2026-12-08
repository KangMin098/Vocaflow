// apps/web/src/lib/play-content/original-books.ts
// Play 「원작 그림책」 투영 — library_books 행 → 쪽(보관 삽화 + 원문 글) + 책 끝 출처 표기.
// 원문은 바꾸지 않는다(개작 없음). 낭독 음원은 쓰지 않는다. 읽기는 숙달 근거가 아니다.

export interface PlayOriginalPage {
  image: string
  text: string
}

export interface PlayOriginalBook {
  id: string
  title: string
  pages: PlayOriginalPage[]
  credit: string
  license: string
  changes: string
  sourceUrl: string | null
}

interface BookRow {
  id: string
  title: string
  license: string | null
  illustrations: unknown
  curation_metadata: { publication_attribution?: { credit?: string; license?: string; changes?: string; sources?: { url?: string }[] } } | null
}

const ARCHIVED = /^https:\/\/[a-z0-9]+\.supabase\.co\/storage\/v1\/object\/public\/book-reader-assets\//

export function projectPlayOriginalBook(row: BookRow): PlayOriginalBook | null {
  const attribution = row.curation_metadata?.publication_attribution
  if (!attribution?.credit) return null
  const list = Array.isArray(row.illustrations) ? (row.illustrations as { url?: unknown; alt?: unknown; idx?: unknown }[]) : []
  const pages = [...list]
    .sort((a, b) => Number(a.idx ?? 0) - Number(b.idx ?? 0))
    .flatMap((ill) => (typeof ill.url === 'string' && ARCHIVED.test(ill.url) ? [{ image: ill.url, text: typeof ill.alt === 'string' ? ill.alt.trim() : '' }] : []))
  // 보관되지 않은 삽화가 하나라도 있으면 쪽 순서가 원작과 어긋난다 — 책 전체를 내보내지 않는다.
  if (pages.length === 0 || pages.length !== list.length) return null
  return {
    id: row.id,
    title: row.title,
    pages,
    credit: attribution.credit,
    license: attribution.license ?? row.license ?? '',
    changes: attribution.changes ?? '',
    sourceUrl: attribution.sources?.[0]?.url ?? null,
  }
}
