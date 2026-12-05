# 플랫폼 표지 목록 · 도서 쪽 연결 제안 (COVER-IMAGE-WORKORDER 8절 · 팀원 F)

- 조사일 2026-12-05 · 개발 DB `jajenrevcbmrpaliomxv` **SELECT 만**(service role, 메인 `.env.local` 읽기 전용 스크립트) · 코드는 이 worktree 기준.
- DB 쓰기·커밋 없음. 마이그레이션 `20261205220000_cover_art_pipeline.sql` 은 **아직 DB 에 없다**(`cover_art_orders` 조회 시 "table not found").

## 1. 표지를 보여 주는 물건 전부

| 종류(`target_kind`) | 렌더 경로(코드) | 표지 출처 | 개수 | 없음/깨짐 | 이 공정 적용 | 원본 표지 권리 메모 |
|---|---|---|---|---|---|---|
| 교재 권 `textbook_volume` | `lib/textbook/volume-cover.ts` → `@vocaflow/library-pipeline/textbook-cover` (`/admin/csat/catalog` SeriesShelf · 조판 문서) | 코드 생성(글자·액센트만, 그림 없음) | 새 28 시리즈 76권 + 기존 19권(지시서 1·2절) | 그림 0 | **가능 — 이번 작업 1순위** | 자체 제작물, 권리 문제 없음 |
| 도서 `library_book` (LCP·큐레이션 원서) | `BookGridCard` · `BookSpotlight` · `FeaturedBookCard` · `LibraryGrid` · `MyLibraryCarousel` · `PlanClient` → `resolveBookCoverImageUrl()` (`lib/library/generated-book-covers.ts`) ; 없으면 `GradientBookCover`/`bookCover()` 그라디언트 | ① 생성 그림 레지스트리(`book-cover-registry.json` 331 + 코드 내 파일럿 62, `public/images/book-covers`·`catalog-artwork`) ② `library_books.cover_image_url` 원본 ③ 그라디언트 | 전체 457 · **발행 293** | 발행 중 원본 URL 없음 37 (그중 생성 그림 있음 13 → **어떤 그림도 없는 발행 도서 24**) · 원본 URL 깨짐 **0/256** (GET·content-type 검사) | 가능 — 2순위(3절) | 원본 URL 출처: standardebooks.org 312 · storage.googleapis.com(StoryWeaver) 20 · gutenberg.org 2. SE 표지는 본문(PD)과 별개로 **SE 가 그림 권리를 따로 확인한 PD 미술**이지만 표지 디자인·편집 크레딧은 SE 표기 관례가 있다. StoryWeaver 는 CC BY 4.0 — 그림 작가 표기 의무 |
| LCP Story `lcp_story` | `lib/library/story/learner.ts` (`story_discovery` RPC · `story.releases`) | **없음** — 제목·hook 텍스트 카드 | DB `story` 스키마는 PostgREST 미노출, `story_discovery` 는 service role 에도 권한 거부 → 이번 조사로 수 못 셈 | 표지 열 자체 없음 | 가능하나 열/저장처 없음 — 대장에 종류만 연다 | 자체 편집본(교과 변형), 원본 표지 없음 |
| 만화 `comic` (PDCP) | `/comics/restored` · `pd_comic_issues.cover_url` · `pd_comic_series.cover_url` | 원본 스캔 첫 장(자체 Storage 업로드) | 호 969 · 시리즈 101 | 호 **859 없음**(110 있음) · 시리즈 **101 전부 없음** · `comic_books` 표는 DB 에 없음 | 시리즈 단위로는 가능(호는 원본 스캔이 표지라 비권장) | 원본은 PD 만화 스캔 — 표지 그림도 PD(본문과 동일 출처) |
| 단어장/세트 `word_set` | `VocabCoverArt`(`@vocaflow/library-pipeline/vocab-cover-art`, 계열별 도형 문법) · `VocabSetCard` · `GradientBookCover` | 코드 생성 + `cover_emoji`; `shared_word_sets.cover_image_url` 일부 | 16,580 (발행 8,563) | 그림 URL 있는 것 55(전부 미발행) · 이모지도 없는 것 16 | 브랜드 단어장 서가만 가능 — 15k 자동 세트에는 부적합(코드 생성 유지) | 자체 |
| 기사 `other` (ACP `library_articles`) | `cover_image_url`·`cover_image_meta`·`cover_verified_at` 열(20260822) | 원본(언론 og:image 등)을 쓰려던 열 | 발행 572 | **572 전부 없음** | 이번엔 대장 「대상 종류」만 | 언론 사진은 권리 불명 — 생성 그림이 안전 |
| 그 밖 | 도서 OG 이미지 `library/books/[bookId]/opengraph-image.tsx`(원본 URL 사용) · 어드민 `/admin/vocab/collections` | 원본/코드 | — | — | 도서 공정 결과를 따라감 | — |

### 눈에 띈 것 (고치지 않음, 보고만)

- **레지스트리가 이미 원본을 덮고 있다**: 생성 그림 331권 중 **315권은 원본 `cover_image_url` 이 있는 책**이다(`reader-first-20261203` 정책, "Original URLs stay intact" — DB 는 그대로, 화면만 생성 그림). 8절의 「원본 표지 있는 도서를 생성 표지로 바꾸지 않는다」와 어긋나는 기존 결정이므로 리드 판단 필요.
- 원본 URL 이 있는 발행 도서 256 중 생성 그림이 덮은 것을 빼면, 순수 원본 표지로 보이는 발행 도서는 **15권**이다(레지스트리 ∩ 발행 254 − 원본 없음 13 = 241, 256 − 241).
- `RecommendedBooks.tsx`(WordVault 허브)·`library/books/page.tsx`·OG 이미지는 `resolveBookCoverImageUrl` 을 안 거치고 원본 URL 을 바로 쓴다 → 같은 책이 화면마다 다른 표지.

## 2. 도서 표지 현황 수

| 구분 | 수 |
|---|---|
| 발행 도서 | 293 |
| 원본 표지 URL 있음 (깨짐 0) | 256 |
| 원본 URL 없음 | 37 |
| └ 생성 그림 있음 | 13 |
| └ **그림 전혀 없음(그라디언트) — 이 공정 1차 대상** | **24** |
| 미발행(ready 74 · curating 5) 중 원본 없음 + 레지스트리 없음 | 별도 계산 필요(ready 74 는 전부 레지스트리 보유) |
| 원본 표지가 있는 도서 — **바꾸지 않음**, 수만 보고 | 256(발행) / 334(전체) |

발행 무표지 37의 분포: 출처 faded_page·manual·gutenberg·book_dash·pressbooks · 라이선스 PD-Canada 9 · "Public domain in the USA." 10 · PD-US 9 · CC BY 4.0 6 · CC BY-SA 3.0 3 · V5~V9 위주(V6 12 · V7 11) · 태그 없음(`category_tags` 빈 값) 36.

## 3. 도서 그림 문법 — 서가·장르 단위 제안

브랜드 문법(교재)과 섞지 않는다. `grammar_version` 은 `book-<shelf>-v1`. 서가 키는 `category_tags` 첫 매칭 + `age_band`/`is_picture_book` 로 정한다(태그 없는 36권은 큐레이터가 서가 지정 → 그 전엔 `book-general-v1`).

| 서가 키 | 고르는 규칙 | 그림 문법(매체·구도·색) | 금지 |
|---|---|---|---|
| `kids-picture` | `is_picture_book` 또는 age_band=kids | 평면 구아슈/종이 콜라주, 한 인물·한 사물 중심, 밝은 3색 | 사진풍·글자·과잉 디테일 |
| `classic-novel` | classic/literature/romance/coming-of-age/historical | 19세기 판화·목판 톤, 장면 한 컷, 흙색+한 액센트 | 영화 포스터풍·얼굴 클로즈업 |
| `adventure` | adventure/war/young-adult | 넓은 풍경 속 작은 인물, 수평선·지도 모티프 | 액션 블록버스터풍 |
| `mystery-detective` | mystery/detective | 실루엣·그림자·고딕 흑백+한 색 | 피·폭력 묘사 |
| `fantasy-sf` | fantasy/science-fiction | 상징 사물 하나(기계·문·별), 기하 배경, 냉색 | 3D 렌더 질감 |
| `drama-poetry` | drama/poetry/short-story | 무대·막·종이 위 추상 형태, 타이포 공간 넉넉 | 인물 사실화 |
| `nonfiction-essay` | nonfiction/essay/philosophy/politics/religion/reference | 도식·상징 오브젝트, 선화, 2색 | 인물 초상(실존 인물) |
| `humor-satire` | humor/satire | 캐리커처 선화, 여백 많음 | 실존 인물 풍자 |

공통: 표지 글자는 코드가 얹는다(2절) — 그림에 글자 없음 · 세로 2:3 · 상단 1/3 은 제목 자리로 비움 · 실존 인물 얼굴 금지.

## 4. 도서 어드민 표지 화면 자리 · 대상 키 규칙

### 자리
- 1안(권장): `/admin/curation` 의 도서 상세 미리보기 `app/admin/curation/preview/[bookId]/page.tsx` 에 이미 표지(`cover_image_url`)·`BookIllustrationsPanel` 이 있다 → 그 옆에 E 의 표지 컴포넌트를 `target_kind="library_book"` `target_key={bookId}` 로 한 권 단위 배치.
- 2안: 일괄 화면 `/admin/library/covers`(또는 `/admin/curation?view=covers`) — 「그림 없는 발행 도서 24」 필터를 기본으로 주문·후보 고르기. 탭을 추가하면 `lib/admin/help/curation.ts` 의 `tabs` 키를 같은 커밋에서 고친다(AGENTS ② 규칙).

### `target_key` 형식 제안

| target_kind | target_key | 예 | 이유 |
|---|---|---|---|
| `textbook_volume` | `<seriesId>:<step>` | `mid-reading:3` | E 의 정의를 따름(교재 쪽 확정값 우선) |
| `library_book` | `library_books.id`(uuid) | `ac506006-…` | 기존 레지스트리가 id+title 로 묶는다 — 판본이 다르면 id 가 다르다 |
| `lcp_story` | `story.edition_slots`/`work_key` | `work:<work_key>` | release 는 바뀌므로 작품 단위 |
| `comic` | `series:<pd_comic_series.key>` (호 단위는 `issue:<uuid>`) | `series:dell-4color` | 호는 원본 스캔 우선 |
| `word_set` | `shared_word_sets.slug` | — | 브랜드 서가만 |
| `other` | `<table>:<id>` | `library_articles:<uuid>` | 종류만 열어 둠 |

- 적용(`cover_art_applied`)은 도서의 경우 **`library_books.cover_image_url` 을 덮지 않는다** — 기존 레지스트리처럼 원본은 보존하고 해석 함수(`resolveBookCoverImageUrl`)가 적용 그림을 먼저 고르게 한다. 그래야 원본 권리 메모가 살아 있다.
- 주문 brief 에 `title` 을 함께 묶어 판본 바뀜을 막는다(레지스트리와 같은 이유).
