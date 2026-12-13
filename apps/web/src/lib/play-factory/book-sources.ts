// apps/web/src/lib/play-factory/book-sources.ts
//
// **Play 그림책 원천 목록** — StoryWeaver 만이 아니다. 대표 공개 그림책 원천마다
// 라이선스 규칙 · 입고 경로 · 입고기가 쪽 그림을 저장하는지를 한곳에 둔다(클라이언트에서도 읽는 순수 모듈).
//
// 왜 「쪽 그림 저장」을 따로 적나: Play 판·그림 산책은 「쪽 = 그림 + 글」이 단위다. 2026-12-13 실측으로
// 쪽 그림(library_books.illustrations)을 채우는 입고기는 StoryWeaver 하나뿐이고, Book Dash(PDF 텍스트 층)·
// GDL(EPUB 본문)·Bloom(OPDS 본문) 입고기는 글만 저장한다 — 은행의 Book Dash 5권은 그림 0장이다.
// 이 차이를 모르면 「은행에 그림책이 있는데 왜 판을 못 만드나」가 된다.
//
// 수는 여기 적지 않는다 — 조회 때 DB 에서 센다(inventory-server.ts bookSources).
// 정본 설명: docs/vocaflow-2.0/STORYWEAVER_PLATFORM_PLAY_DESIGN.md §8.6.

export type PlayBookSourceId =
  | 'storyweaver'
  | 'book_dash'
  | 'african_storybook'
  | 'lets_read'
  | 'gdl'
  | 'bloom'
  | 'room_to_read'
  | 'gutenberg'

/** pages = 쪽 그림+글을 저장 · text_only = 글만 저장(그림 0) · none = 입고기 없음(카탈로그만) */
export type BookIngestState = 'pages' | 'text_only' | 'none'

export interface PlayBookSource {
  id: PlayBookSourceId
  name: string
  /** 라이선스 규칙 — 책마다 판권 문장을 다시 읽는 것은 입고기가 한다 */
  license: string
  ingest: BookIngestState
  /** 입고 경로 — 관리자 화면 주소 또는 null(없음) */
  orderHref: string | null
  orderLabel: string
  /** Play 에서 쓸 길과 지금 막힌 점 */
  note: string
}

const COLLECT = (method: string) => `/admin/curation?view=collect&method=${method}`
const SOURCING = '/admin/curation?line=sourcing'

export const PLAY_BOOK_SOURCES: readonly PlayBookSource[] = [
  {
    id: 'storyweaver', name: 'StoryWeaver (Pratham Books)', license: 'CC BY 4.0 — 책마다 판권 확인, Readalong·영상은 NC-ND 라 제외',
    ingest: 'pages', orderHref: COLLECT('storyweaver'), orderLabel: '도서 수집 › StoryWeaver ID',
    note: '쪽 그림+글. Pratham 출판 책 우선, Community 원고는 기본 제외·확인. 2026-12-13 실측: 본문(/read)이 책마다 401(로그인 세션 필요)이라 새 입고가 전부 실패 — 같은 Pratham 책은 Let\'s Read·GDL 판으로 받는다.',
  },
  {
    id: 'book_dash', name: 'Book Dash', license: 'CC BY 4.0 전권(판권면 문장으로 확인)',
    ingest: 'pages', orderHref: SOURCING, orderLabel: '도서 수집 › 소싱 요청',
    note: '편집된 아동 그림책이라 내용 품질이 높다. 쪽 그림은 e-book PDF 쪽을 그대로 렌더해 글이 그림 안에 인쇄돼 있다 — 원문·그림 산책은 되지만 Play 판(다시 쓴 글)은 그림 속 글과 겹친다. 2026-12-13 이전 입고본은 다시 처리해야 그림이 생긴다.',
  },
  {
    id: 'african_storybook', name: 'African Storybook', license: 'CC BY 3.0/4.0(책마다 다름)',
    ingest: 'pages', orderHref: SOURCING, orderLabel: '도서 수집 › 소싱 요청',
    note: '리더 화면(readbook.php)에서 쪽 그림+글을 받는다. 뒷표지 라이선스가 CC BY 가 아니거나 그림 이용 문구가 없으면 입고 거부 — 카탈로그의 CC BY 3.0 일부는 실제 NC 다.',
  },
  {
    id: 'lets_read', name: "Let's Read Asia", license: 'CC BY 3.0/4.0 · 일부 CC BY-NC(제외)',
    ingest: 'pages', orderHref: SOURCING, orderLabel: '도서 수집 › 소싱 요청',
    note: '공개 API 로 쪽 그림+글을 받는다. NC 책이 많아 CC BY 만 입고(입고기가 책마다 라이선스를 다시 확인).',
  },
  {
    id: 'gdl', name: 'Global Digital Library', license: '책마다 CC BY·CC BY-NC 섞임 — NC 는 거부',
    ingest: 'pages', orderHref: SOURCING, orderLabel: '도서 수집 › 소싱 요청',
    note: '영어판 EPUB 안의 쪽 그림을 글과 맞춰 보관한다(공개 주소가 없어 바이트로). 2026-12-13 이전 입고본은 다시 처리해야 그림이 생긴다.',
  },
  {
    id: 'bloom', name: 'Bloom Library', license: '책마다 CC BY/BY-SA/NC 섞임 — NC 는 거부',
    ingest: 'text_only', orderHref: SOURCING, orderLabel: '도서 수집 › 소싱 요청',
    note: '입고기는 있으나 글만 저장하고 카탈로그는 아직 비어 있다.',
  },
  {
    id: 'room_to_read', name: 'Room to Read', license: 'StoryWeaver 에 올린 책 — StoryWeaver 판권 규칙',
    ingest: 'pages', orderHref: COLLECT('storyweaver'), orderLabel: '도서 수집 › StoryWeaver ID',
    note: '카탈로그 주소가 전부 storyweaver.org.in — StoryWeaver 입고기로 쪽 그림까지 들어온다. 권리 판정이 보류라 확인 먼저.',
  },
  {
    id: 'gutenberg', name: 'Project Gutenberg(아동 그림책)', license: '퍼블릭 도메인',
    ingest: 'text_only', orderHref: COLLECT('id'), orderLabel: '도서 수집 › Gutenberg ID',
    note: '옛 그림책(퍼블릭 도메인)은 있으나 입고기가 글만 저장한다. 아이 판정(kids)·그림책 표시된 책만 작업대에 든다.',
  },
]

export const PLAY_BOOK_SOURCE_IDS = PLAY_BOOK_SOURCES.map(s => s.id)

export const INGEST_LABEL: Record<BookIngestState, string> = { pages: '쪽 그림+글', text_only: '글만(그림 0)', none: '입고기 없음' }

export function bookSourceOf(id: string | null | undefined): PlayBookSource | null {
  return PLAY_BOOK_SOURCES.find(s => s.id === id) ?? null
}

/** 쪽 그림이 없으면 Play 판·그림 산책을 만들 수 없다 — 그 이유 한 문장. 그림이 있으면 null. */
export function pagesBlocker(source: string | null | undefined, pageImages: number): string | null {
  if (pageImages > 0) return null
  const s = bookSourceOf(source)
  const name = s?.name ?? source ?? '원천'
  return s?.ingest === 'pages'
    ? `${name} 책인데 쪽 그림이 비어 있음 — 다시 입고 필요`
    : `${name} 입고기는 글만 저장 — 쪽 그림 입고 전엔 Play 판·그림 산책 불가`
}

/** 원천별 은행·카탈로그 수(조회 때 계산). */
export interface BookSourceCounts {
  /** 은행(발행·대기) 책 */
  bank: number
  /** 그중 쪽 그림이 있는 책 */
  bankWithPages: number
  /** 그중 book_v_level ≤ 1 */
  bankV01: number
  /** 카탈로그 전체 — 그림책 수로 셀 수 없는 원천(Gutenberg)은 null */
  catalog: number | null
  /** 카탈로그 권리 판정 hold·reject */
  catalogBlocked: number | null
}
