// apps/web/src/lib/play-content/original-books.ts
// Play 「원작 그림책」 투영 — library_books 행 → 쪽(보관 삽화 + 원문 글) + 책 끝 출처 표기.
// 원문은 바꾸지 않는다(개작 없음). 낭독 음원은 쓰지 않는다. 읽기는 숙달 근거가 아니다.

export interface PlayOriginalPage {
  image: string
  text: string
}

/** Play 도서 슬레이트 밴드 — A = V0(소리·글자 섬) · B = V1(파닉스·낱말 섬) · C = V1~V2(문장·이야기 섬). */
export const PLAY_BOOK_BANDS = ['A', 'B', 'C'] as const
export type PlayBookBand = (typeof PLAY_BOOK_BANDS)[number]
export const PLAY_BOOK_SHELVES = ['이야기', '과학·자연', '세계·사람', '생활'] as const
export type PlayBookShelf = (typeof PLAY_BOOK_SHELVES)[number]

/** 원천 이름 — 출처 링크 문구. */
const SOURCE_NAMES: Readonly<Record<string, string>> = {
  storyweaver: 'StoryWeaver',
  lets_read: "Let's Read",
  african_storybook: 'African Storybook',
  gdl: 'Global Digital Library',
  book_dash: 'Book Dash',
}

export interface PlayOriginalBook {
  id: string
  title: string
  pages: PlayOriginalPage[]
  credit: string
  license: string
  changes: string
  sourceUrl: string | null
  sourceName: string
  /** 원천 쪽 그림 안에 글이 인쇄돼 있다(Book Dash e-book PDF 쪽 렌더) — 글을 화면에 다시 쓰지 않고 읽기 보조(스크린리더)로만 둔다. */
  textInImage: boolean
  /** 슬레이트에 없는 책(예: 예전 StoryWeaver 발행분)은 null — 「전체」에만 보인다. */
  band: PlayBookBand | null
  shelf: PlayBookShelf | null
}

interface BookRow {
  id: string
  title: string
  source?: string | null
  license: string | null
  illustrations: unknown
  curation_metadata: {
    publication_attribution?: { credit?: string; license?: string; changes?: string; sources?: { url?: string }[] }
    play_slate?: { band?: unknown; shelf?: unknown }
  } | null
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
  const slate = row.curation_metadata?.play_slate
  return {
    id: row.id,
    title: row.title,
    pages,
    credit: attribution.credit,
    license: attribution.license ?? row.license ?? '',
    changes: attribution.changes ?? '',
    sourceUrl: attribution.sources?.[0]?.url ?? null,
    sourceName: SOURCE_NAMES[row.source ?? 'storyweaver'] ?? row.source ?? '',
    textInImage: row.source === 'book_dash',
    band: (PLAY_BOOK_BANDS as readonly unknown[]).includes(slate?.band) ? (slate!.band as PlayBookBand) : null,
    shelf: (PLAY_BOOK_SHELVES as readonly unknown[]).includes(slate?.shelf) ? (slate!.shelf as PlayBookShelf) : null,
  }
}
