// apps/web/src/lib/library/published-book.ts
//
// 라이브러리 도서 노출용 도메인 타입 (단일 출처).
// LibraryGrid / BooksExplorer / BookGridCard / book-detail-variant 가 공유 —
// LibraryGrid 에 두면 컴포넌트 ↔ 헬퍼 간 순환 import 가 생기므로 lib 으로 분리.

import type { BookIllustrationStatus } from './book-illustration-status'

export type EnrollmentState = 'not_enrolled' | 'enrolled' | 'in_progress' | 'completed'

export interface PublishedBook {
  id: string
  title: string
  author: string | null
  cefr_level: string | null
  cefr_band: string | null
  book_v_level: number | null
  /** 낱말 95%를 아는 칸 — 학습자에게는 이 값만 보인다(book_v_level 은 관리자 전용) */
  readable_from_v?: number | null
  word_count: number | null
  chapter_count: number | null
  illustration?: BookIllustrationStatus | null
  reading_minutes: number | null
  word_set_count?: number
  cover_from?: string | null
  cover_to?: string | null
  /** 원천 표지 이미지 URL (Gutenberg/SE/StoryWeaver) — 상세 sheet hero 에 실 표지 */
  cover_image_url?: string | null
  /** 그림책 여부 (삽화≥4 + 짧은 텍스트) — i+1 임계 삽화 보정용 */
  is_picture_book?: boolean
  // i+1 적합도 — V레벨별 기지어 커버리지 (compute_book_coverage)
  lexical_coverage?: Record<string, number> | null
  // 큐레이션 메타 (library_seed_catalog join)
  synopsis_ko?: string | null
  learning_value?: string | null
  themes?: string[] | null
  est_basis?: string | null
  est_cefr?: string | null
  age_band?: string | null
  /** `library_books.age_band`(kids·teen·all·adult) — 구간 서가 규칙용. 위 age_band(큐레이션 "10+" 텍스트)와 다르다 */
  shelf_age?: string | null
  /** 학습자 구간의 기본 서가에서는 빠지고 검색으로만 열리는 책 */
  shelf_hidden?: boolean
  genre_norm?: string | null
  /**
   * 챕터 난이도 분포 (V레벨 → 챕터 수). `curation_metadata.chapter_v_hist`.
   * 책 라벨(p75)이 가리는 진입로를 발견 단계에서 열기 위한 값 —
   * 실측 2026-08-30: 책 단위로는 고1(V5) 이 2권뿐인데 챕터로는 87권에 263개 있었다.
   */
  chapter_v_hist?: Record<string, number> | null
  description_en?: string | null
  // 탐색/추천/정렬 시그널
  /** library_seed_catalog.popularity_rank (작을수록 인기) */
  popularity_rank?: number | null
  /** librivox_audio 존재 여부 (원어민 음성) */
  has_audio?: boolean
  /** 발행된 만화 존재 여부 (comic_books.status='published') — 포맷 배지/필터용 */
  has_comic?: boolean
  /** 만화 진입 경로 — 등록: /text/[chapter]/comic · 미등록: 만화 상세(프리뷰). has_comic 일 때만 유효 */
  comic_href?: string | null
  /** 만화 진도 0~100 (comic_read_progress) — 본문 진도(progress_pct)와 분리 회계 */
  comic_progress_pct?: number
  comic_completed?: boolean
  /** 정렬 '신규순' 용 */
  published_at?: string | null
  // 사용자별 enrollment 상태 + 진행도 + 동적 CTA
  enrollment_state?: EnrollmentState
  progress_pct?: number
  cta_href?: string
  cta_label?: string
}
