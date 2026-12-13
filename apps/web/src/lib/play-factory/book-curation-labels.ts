// apps/web/src/lib/play-factory/book-curation-labels.ts
// 책 단위 큐레이션 판정(book-curation.ts)의 이름표 — 클라이언트 화면이 파이프라인 패키지 없이 쓰도록 분리했다.

export type BookVerdict = 'proceed' | 'check' | 'exclude'
export type BookPlan = 'original' | 'play_edition' | 'picture_walk'

export const BOOK_VERDICT_LABEL: Record<BookVerdict, string> = { proceed: '큐레이션 진행', check: '내용 확인 후', exclude: 'Play 제외' }
export const BOOK_PLAN_LABEL: Record<BookPlan, string> = { original: '원문 그대로(V0~1)', play_edition: 'Play 판(다시 쓰기)', picture_walk: '그림 산책(그림만)' }
