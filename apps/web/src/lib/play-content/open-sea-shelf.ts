// apps/web/src/lib/play-content/open-sea-shelf.ts
// 56차 — 열린 바다 들머리 책장(순수 함수). 개발에서 열리는 혼자 읽기 책 가운데 쓰임 구간에 'open' 이 든 책을 단계(1~4)별로 놓는다.
// 글 없는 책장: 표지 그림·단계 표시만. 책 고르기 순서는 제목 순(같은 입력 → 같은 책장). 읽은 양은 보상에 들어가지 않는다(기록 없음).
import type { DevOpenBook } from '@/lib/play-factory/band-stock'
import type { OpenSeaStage } from '@/lib/play-factory/open-sea-stage'
import type { TodayBook, TodayBookPick } from './book-reads'

export const OPEN_SEA_SHELF_STAGES: readonly OpenSeaStage[] = [1, 2, 3, 4]

export interface OpenSeaShelfBook { id: string; title: string; cover: string; stage: OpenSeaStage }

/** 들머리 책장에 놓을 책 id — 혼자 읽기 · 쓰임 'open' · 단계가 있는 책만. */
export function openSeaBookIds(books: readonly DevOpenBook[]): Map<string, OpenSeaStage> {
  const out = new Map<string, OpenSeaStage>()
  for (const b of books) {
    if (b.kind !== 'solo_read' || !(b.usageBands as readonly string[]).includes('open') || !b.seaStage) continue
    out.set(b.bookId, b.seaStage)
  }
  return out
}

/** 만든 책(소리 없는 쪽)에 단계를 붙여 책장을 만든다 — 표지는 첫 쪽 그림. 쪽이 없거나 그림 주소가 없는 책은 뺀다. */
export function openSeaShelf(books: readonly TodayBook[], stages: ReadonlyMap<string, OpenSeaStage>): OpenSeaShelfBook[] {
  return books.flatMap((book) => {
    const stage = stages.get(book.id)
    const cover = book.pages[0]?.image
    return stage && cover && book.silent ? [{ id: book.id, title: book.title, cover, stage }] : []
  }).sort((a, b) => a.stage - b.stage || a.title.localeCompare(b.title) || a.id.localeCompare(b.id))
}

/** 열린 바다 책 한 권을 혼자 읽기로 연다 — 고른 책이라 적합도는 재지 않는다(근거·보상에 쓰지 않는다). */
export function openSeaPick(book: TodayBook): TodayBookPick {
  return { book, coverage: 0, mode: 'alone', independentEligible: false, levelShortage: false, reading: 'solo' }
}
