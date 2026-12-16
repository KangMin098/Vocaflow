// packages/library-pipeline/src/types.ts
// LCP v2.0 — Shared types

export type LibrarySource =
  | 'gutenberg'
  | 'standard_ebooks'
  | 'wikisource'
  | 'wikibooks'
  | 'librivox'
  | 'openstax'
  | 'simple_wikipedia'
  | 'storyweaver'
  | 'pressbooks'
  | 'manual'
  // 그림책 소스(2026-12-04 · source CHECK 확장 마이그레이션 적용 후 적재 가능)
  | 'gdl'
  | 'book_dash'
  | 'bloom'
  | 'faded_page'
  // Let's Read (The Asia Foundation) — DB source CHECK 에 이미 있다(2026-12-13 확인)
  | 'lets_read'
  | 'african_storybook'

/** 그림책 페이지(=문단)별 삽화 (링크 방식). idx = 본문 문단 인덱스. */
export interface BookIllustration {
  idx: number
  url: string
  alt?: string
  /** 자체 저장소에 보관한 경우 — 보관 바이트의 SHA-256 과 원천 주소(출처 확인용, 화면에서 불러오지 않는다). */
  sha256?: string
  source_url?: string
}

export type LibraryBookStatus =
  | 'queued'
  | 'ingesting'
  | 'normalizing'
  | 'segmenting'
  | 'analyzing'
  | 'curating'
  | 'ready'
  | 'published'
  | 'archived'
  | 'failed'

export type CefrLevel = 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2'

/** Stage S2 INGEST 결과 */
export interface RawBook {
  source: LibrarySource
  source_id: string
  source_url: string
  title: string
  author?: string
  author_birth_year?: number
  author_death_year?: number
  language: string
  license: string
  /** 번역자 이름 — 원천 메타가 알려 줄 때만 (Gutenberg RDF marcrel:trl). 번역 권리 게이트 입력. */
  translators?: string[]
  raw_content: string //   boilerplate 포함
  fetched_at: Date
  /** 그림책 페이지별 삽화 (StoryWeaver 등). 본문 문단과 idx 정합. */
  illustrations?: BookIllustration[]
  /** 원천 표지 이미지 URL (소스가 직접 제공 시 — resolveCoverImageUrl 우회). */
  cover_image_url?: string
  /**
   * 공개 주소가 없는 그림(EPUB zip 안 삽화 등)의 바이트 — 키는 illustrations[].url · cover_image_url 의 원천 표시 주소.
   * archiveBookImages 가 내려받는 대신 이 바이트를 자체 저장소에 올린다. Map 이라 JSON 직렬화에 실리지 않는다({}).
   * 이 값을 가진 소스는 반드시 보관 대상(ARCHIVED_IMAGE_SOURCES)이어야 한다 — 원천 표시 주소는 화면이 열 수 없다.
   */
  image_bytes?: ReadonlyMap<string, Uint8Array>
  /** 단일 스트림 낭독 오디오 URL (StoryWeaver readalong mp3 등). */
  audio_url?: string
  /** 짧은 줄거리/시놉시스 (소스 제공 시 — library_books.description). */
  description?: string
  /**
   * 원천 표기(저작자·출판사·라이선스 문장) — CC BY 표기 의무. library_books.curation_metadata.attribution 에
   * 키 하나로 보관(mergeAttributionMetadata). 그림책 소스(GDL·Book Dash·Bloom)가 채운다.
   */
  attribution?: string
  /**
   * 구조화 출처 — `vocaflow/book-attribution@1`. library_books.curation_metadata.publication_attribution 에
   * 키 하나로 보관(mergeAttributionMetadata). 화면은 apps/web/src/lib/library/book-attribution.ts 가 읽는다.
   */
  publication_attribution?: BookPublicationAttribution
  /**
   * 글 없는 그림책(stage 0) — 본문 글이 한 쪽도 없고 그림 쪽만 있다. 쪽마다 ' ' 자리표시 문단 + 삽화.
   * 원천이 글 없는 그림 쪽을 2쪽 이상 줄 때만 ingester 가 켠다. 그 밖의 「본문 없음」은 계속 멈춘다.
   */
  wordless?: boolean
}

/** 책 끝·보호자 화면의 출처 표기. credit 은 CC BY 표기 문장, 나머지는 검색·검수용 구조 값. */
export interface BookPublicationAttribution {
  schema: 'vocaflow/book-attribution@1'
  credit: string
  license: string
  illustrationLicense?: string
  changes: string
  sources: { title: string; url: string }[]
  authors: string[]
  translators?: string[]
  illustrators: string[]
  publisher: string | null
  donors: string[]
}

/** Stage S3 NORMALIZE 결과 */
export interface NormalizedBook {
  raw: RawBook
  body: string //          boilerplate 제거된 본문
  body_hash: string //     SHA-256
}

/** Stage S4 SEGMENT 결과의 단일 chapter */
export interface ChapterSegment {
  chapter_idx: number
  chapter_title?: string
  /** 계층 그룹 라벨 (Volume/Book 또는 sub-book) — 평면 chapter_idx 유지, 리더 그룹핑용. 평면책은 undefined */
  group_label?: string
  /** 원본 소스의 해당 챕터 deep-link URL (SE: TOC href 매핑). 매핑 실패·타 소스는 undefined → 렌더가 도서 TOC 로 fallback */
  source_href?: string
  content: string
  word_count: number
  paragraph_offsets: number[]
  sentence_offsets: number[]
}

/** Stage S5 ANALYZE 결과의 단일 단어 */
export interface ChapterWord {
  word: string
  chapter_idx: number
  frequency_in_chapter: number
  frequency_in_book: number
  first_sentence: string
  base_learning_value: number
  /** Phase 3 — 첫 등장 chapter 문맥의 지배 POS (winkNLP). sense 매칭용. */
  context_pos: string | null
}

/** Stage S5 ANALYZE 전체 결과 */
export interface AnalyzedBook {
  book_id: string
  cefr_level: CefrLevel
  cefr_confidence: number
  word_count: number
  chapter_count: number
  reading_minutes: number
  words: ChapterWord[]
  llm_cost_usd: number
}

/** Stage S6 CURATE 자동 판정 결과 */
export type CurationDecision =
  | { type: 'auto_publish' }
  | { type: 'admin_review'; reason: string }
  | { type: 'reject'; reason: string }

/** 책 분할 알고리즘 옵션 */
export interface SegmentOptions {
  /** chapter 감지 실패 시 fallback 단어 수 (기본 5000) */
  fallbackChunkWords?: number
  /** chapter 최소 단어 수 (이보다 짧으면 다음과 병합 가능) */
  minChapterWords?: number
}
