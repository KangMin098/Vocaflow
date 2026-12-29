// apps/web/src/app/(main)/library/books/page.tsx
//
// 도서관 — 간결한 서가 머리, 표지를 보존하는 추천 작품, 학습 상태별 선반과 검색.

import type { SupabaseClient } from '@supabase/supabase-js';

import { BandReadingLines } from '@/components/curriculum/BandReadingLines';
import { FlowGate } from '@/components/csat/flows/FlowGate';
import { Screen } from '@/components/ui/ios';
import { createClient } from '@/lib/supabase/server';
import { pagedSelect, pagedSelectIn } from '@/lib/supabase/paged-select';
import { BooksExplorer } from '@/components/library/browse/BooksExplorer';
import { ShelfEmptyState } from '@/components/library/shared/ShelfEmptyState';
import { ComicHeroCard, type ComicHeroItem } from '@/components/comic/ComicHeroCard';
import { comicBookIdsOf, fetchComicCatalog } from '@/lib/comic/catalog';
import { applyBookCatalogGate } from '@/lib/library/publish-gate';
import { isReadingDoneStatus } from '@/lib/library/reading-lifecycle';
import { fetchPublishedBookWordSetCounts } from '@/lib/library/word-set-counts';
import type { PublishedBook } from '@/lib/library/published-book';
import { asAudienceBand, childLevelCeiling, countShelfReadingKinds, coveredFirst, shelfEntryLevel, shelveForBand } from '@/lib/library/band-shelf-catalog';
import { shelfReadingLines } from '@/lib/curriculum/reading-lines';
import type { AudienceBand } from '@/lib/learner/audience';
import { reviewedBookShowcase, reviewedBookIllustrationStatus } from '@/lib/reader/reviewed-book-illustrations';

/** 만화 히어로에 노출할 최대 도서 수 (커버 조회 상한과 동일) */
const HERO_N = 4;

export const metadata = {
  title: '도서',
  description: '큐레이션된 영어 학습 자료',
};

// ⚠️ `revalidate = 60` 이었다. 동작에는 영향이 없었지만(`createClient()` → `cookies()` 가
//    동적 렌더를 강제한다) **캐시되는 것처럼 읽히는 죽은 설정**이라, 나중에 사용자별 조회를
//    빼는 리팩터에서 남의 진도가 캐시될 여지를 남겼다. 이웃 화면들은 이미 의도를 적어 뒀다
//    (`library/scripts` · `library/vocab` · `comics/adapted` 전부 force-dynamic).
export const dynamic = 'force-dynamic';

export default async function LibraryBooksPage({
  searchParams,
}: {
  searchParams?: { show?: string };
}) {
  // `?show=all` — 전체 탐색 그리드를 처음부터 전량 그린다.
  //   기본 화면은 60장만 그려 초기 HTML 을 절반으로 줄였는데(BooksExplorer 의 GRID_PAGE),
  //   그러면 나머지 도서가 **링크로 닿지 않는 고아**가 된다. 그래서 전량으로 가는
  //   주소를 하나 판다 — 버튼(JS)과 달리 링크는 크롤러도 따라온다.
  //   이 화면은 auth.getUser() 로 이미 요청마다 렌더되므로 searchParams 를 읽어도
  //   새로 잃는 캐시가 없다.
  const showAll = searchParams?.show === "all";
  const client = (await createClient()) as unknown as SupabaseClient;
  const illustrationMetadataByBook = new Map<string, unknown>();

  // 학습자 V레벨 — i+1 적합도 판정용 (미진단 시 0 → 배지 미표시)
  let userVLevel = 0;
  let userDiagnosed = false;
  // 학습자 단계 — 추천 길이/cold-start 가중 (user_stats 미존재 시 cold)
  let userMastery: 'cold' | 'warm' | 'hot' = 'cold';
  // 구간 서가(지시함 ⑩-2) — 학습자 구간을 모르면 목록을 거르지 않는다.
  let audienceBand: AudienceBand | null = null;
  const {
    data: { user },
  } = await client.auth.getUser();
  if (user) {
    const { data: profile } = await client
      .from('user_profiles')
      .select('current_v_level, v_level_diagnosed_at, audience_band')
      .eq('user_id', user.id)
      .maybeSingle();
    const prof = profile as { current_v_level: number | null; v_level_diagnosed_at: string | null; audience_band?: string | null } | null;
    audienceBand = asAudienceBand(prof?.audience_band);
    userVLevel = prof?.current_v_level ?? 0;
    // 진단 여부 = 진단 시각이 있거나 V1 이상 (V0 으로 진단받은 학습자도 진단 완료)
    userDiagnosed = prof?.v_level_diagnosed_at != null || userVLevel > 0;

    const { data: stats } = await client
      .from('user_stats')
      .select('mastery_level')
      .eq('user_id', user.id)
      .maybeSingle();
    const m = (stats as { mastery_level: string | null } | null)?.mastery_level;
    if (m === 'warm' || m === 'hot') userMastery = m;
  }

  // v06.34 — 사용자별 enrollment + 진행도 fetch (texts 1 쿼리).
  //   bookId → { totalChapters, completedChapters, resumeTextId(첫 미완료 chapter) }
  // resumeTextId 가 없으면 첫 chapter 또는 마지막 chapter 의 textId 사용 (재학습 CTA).
  const enrollmentByBook = new Map<
    string,
    { completed: number; total: number; resumeTextId: string | null; inProgressTextId: string | null; firstTextId: string }
  >();

  // 공개 출시 판정은 published_at (정식 publish RPC 가 찍음) 으로 한다.
  // status='published' 단독은 부족 — 그 값은 챕터 단어장 발행 트리거를 쏘는
  // 메커니즘으로도 쓰여(ready→published) published_at 없이 올라간 도서가 섞임.
  // 조건 자체는 lib/library/publish-gate.ts 가 단일 출처(스크립트/만화와 함께 관리).
  // ⚠️ **`.range()` 로 끝까지 받는다.** 예전에는 상한 없이 한 번만 select 했다 —
  //    PostgREST 는 한 응답에 1,000행까지만 주고 **오류 없이** 자른다(`lib/supabase/paged-select.ts`).
  //    지금 카탈로그는 312권이라 아직 안 걸리지만, `library_articles` 만 해도 ready 18,819 ·
  //    queued 35,545 가 대기 중이고 도서 발행 대기도 남아 있다. 넘기는 순간 학습자는
  //    "없다" 로 읽고, 오류가 아니라서 아무도 못 잡는다 — 이 저장소가 이미 세 번 치른 값이다.
  let catalogFailed = false;
  // T-0423 — 내 진행(texts · comic_read_progress) 조회 실패. 실패를 「안 읽음」으로 접으면 모든 책이
  //   미리보기 0% 로 보인다 — 카탈로그는 그대로 그리고, 진행을 읽지 못했다고 따로 말한다.
  let progressUnavailable = false;
  let books: PublishedBook[] = [];
  const readAlongByBook = new Map<string, { v: number | null; newWords: number | null }>();
  try {
    books = await pagedSelect<PublishedBook>(
      (from, to) =>
        applyBookCatalogGate(
          client
            .from('library_books')
            .select(
              // ⚠️ librivox_audio 는 **일부러 빼 놨다.** 이 화면이 그 jsonb 로 하는 일은
              //   has_audio 불리언 하나를 만드는 것뿐인데, 2026-08-30 실측에서 그 열 하나가
              //   조회 payload 408KB 중 178KB(44%)를 차지했다 — 오디오를 가진 5권이
              //   권당 수십 KB짜리 챕터 매핑을 싣고 오기 때문이다. 아래에서 id 만 따로 받는다.
              'id, title, author, cefr_level, cefr_band, book_v_level, readable_from_v, ' +
                'word_count, chapter_count, reading_minutes, cover_from, cover_to, cover_image_url, lexical_coverage, ' +
                'is_picture_book, published_at, curation_metadata, shelf_age:age_band',
            ),
        )
          .order('published_at', { ascending: false })
          .range(from, to),
      '도서 카탈로그',
    );
    // 함께 읽는 칸(그림책만) — 어린이 구간에서만 따로 읽는다. 열이 없거나 실패해도 카탈로그는 뜬다(빈 맵).
    if (childLevelCeiling(audienceBand ?? 'general') !== null) {
      try {
        const rows = await pagedSelect<{ id: string; read_along_from_v: number | null; new_words_at_read_along: number | null }>(
          (from, to) =>
            client
              .from('library_books')
              .select('id, read_along_from_v, new_words_at_read_along')
              .eq('status', 'published')
              .eq('is_picture_book', true)
              .not('read_along_from_v', 'is', null)
              .range(from, to),
          '도서 함께 읽는 칸',
        );
        for (const r of rows) readAlongByBook.set(r.id, { v: r.read_along_from_v, newWords: r.new_words_at_read_along });
      } catch {
        readAlongByBook.clear();
      }
    }
    // 구간 서가 — 검색에서도 안 열릴 책은 빼고, 기본 목록에서만 빠질 책(고등·일반의 kids)은 shelf_hidden 으로 넘긴다.
    // 어린이 구간은 칸 상한도 건다 — 연령대 all 인 V8 희곡이 미취학 서가에 오르지 않게(6막 1차 결함 #3).
    // 입구 칸은 혼자·함께 읽는 칸 중 낮은 쪽 — 머리의 「함께 읽는 그림책」이 진열에도 오르게(6막 2차 N2).
    books = shelveForBand(audienceBand, books, (b) => b.shelf_age, (b) =>
      shelfEntryLevel(b.readable_from_v, readAlongByBook.get(b.id)?.v, b.is_picture_book === true),
    );
    // 어린이 서가는 표지 있는 책부터(6막 3차 R3-1).
    if (childLevelCeiling(audienceBand ?? 'general') !== null) books = coveredFirst(books, (b) => b.cover_image_url);
  } catch {
    // 실패를 빈 목록으로 뭉개지 않는다 — 화면이 「아직 없어요」 대신 「못 불러왔어요」를 말한다.
    catalogFailed = true;
    books = [];
  }

  if (books.length > 0) {
    const ids = books.map((b) => b.id);

    // 오디오 보유 여부 — 본문(jsonb)이 아니라 id 만 받는다. 조건이 "NULL 이 아님" 하나라
    //   PostgREST 필터로 끝나고, 응답은 몇 줄짜리다.
    const audioBookIds = new Set<string>();
    {
      const { data: audioRows } = await client
        .from('library_books')
        .select('id')
        .eq('status', 'published')
        .not('librivox_audio', 'is', null);
      for (const r of (audioRows ?? []) as { id: string }[]) audioBookIds.add(r.id);
    }

    // "단어장 N" 배지 — 개수 집계는 word-set-counts.ts 가 단일 출처.
    //   여기서 세트 행을 직접 받아 세면 PostgREST 1,000행 상한에 잘린다(2026-08-30 실측:
    //   발행 300권을 넘기는 순간 정확히 1000행에서 잘렸다). 잘려도 오류가 아니라서
    //   배지만 조용히 0 이 된다 — 그래서 페이지네이션과 오류 전파를 그 모듈에 맡긴다.
    let countsByBook = new Map<string, number>();
    try {
      countsByBook = await fetchPublishedBookWordSetCounts(client);
    } catch {
      // 개수를 못 세도 카탈로그 자체는 떠야 한다. 배지만 빠진다.
      countsByBook = new Map();
    }

    // v06.34 — library_seed_catalog 에서 curation_meta 가져와 도서별 매핑 (선택 모달용)
    //
    // ⚠️ `.in()` 을 **한 번에** 보내고 있었다. `.in()` 은 GET 쿼리스트링이라 id 수만큼 URL 이
    //    길어지는데, UUID 312개면 약 11,500자다 — 실측 성공 구간(~11,100자)을 이미 넘었고
    //    첫 실패 모드가 **7.5초 뒤의 `fetch failed`** 라 화면에서는 "느리다" 로만 보인다
    //    (`lib/supabase/paged-select.ts` 의 IN_VALUE_MAX_CHARS 표). 길이로 쪼개고 각 조각을
    //    `.range()` 로 끝까지 받는다. 실패해도 카탈로그 자체는 떠야 하므로 삼키되 비운다.
    let seeds: Array<{
      imported_book_id: string | null;
      est_v_level: number | null;
      curation_meta: Record<string, unknown> | null;
      description: string | null;
      popularity_rank: number | null;
    }> = [];
    try {
      seeds = await pagedSelectIn<(typeof seeds)[number]>(
        ids,
        (chunk, from, to) =>
          client
            .from('library_seed_catalog')
            .select('imported_book_id, est_v_level, curation_meta, description, popularity_rank')
            .in('imported_book_id', chunk)
            .range(from, to),
        '도서 큐레이션 메타',
      );
    } catch {
      seeds = [];
    }

    const curationByBook = new Map<
      string,
      {
        est_v_level: number | null;
        curation_meta: Record<string, unknown> | null;
        description: string | null;
        popularity_rank: number | null;
      }
    >();
    for (const s of (seeds ?? []) as Array<{
      imported_book_id: string | null;
      est_v_level: number | null;
      curation_meta: Record<string, unknown> | null;
      description: string | null;
      popularity_rank: number | null;
    }>) {
      if (!s.imported_book_id) continue;
      curationByBook.set(s.imported_book_id, {
        est_v_level: s.est_v_level,
        curation_meta: s.curation_meta,
        description: s.description,
        popularity_rank: s.popularity_rank,
      });
    }

    // 사용자 enrolled 도서들의 texts 행을 도서 ID 묶음별로 조회 (chapter_idx ASC).
    if (user) {
      let texts: unknown[] | null = null;
      try {
        texts = await pagedSelectIn(
          ids,
          (chunk, from, to) => client
            .from('texts')
            .select('id, library_book_id, chapter_idx, status')
            .eq('user_id', user.id)
            .in('library_book_id', chunk)
            .order('chapter_idx', { ascending: true })
            .order('id')
            .range(from, to),
          '도서별 학습 진행',
        );
      } catch {
        progressUnavailable = true;
      }
      const rows = (texts ?? []) as Array<{
        id: string;
        library_book_id: string;
        chapter_idx: number;
        status: string;
      }>;
      for (const r of rows) {
        const cur = enrollmentByBook.get(r.library_book_id) ?? {
          completed: 0,
          total: 0,
          resumeTextId: null as string | null,
          inProgressTextId: null as string | null,
          firstTextId: r.id,
        };
        cur.total += 1;
        // conquered 도 읽기 완료다 — 'completed' 만 세면 정복한 장이 「이어서 학습」 대상이 되고 진행률이 깎인다.
        if (isReadingDoneStatus(r.status)) cur.completed += 1;
        // 첫 미완료 chapter = resume target (chapter_idx ASC 정렬됨)
        else if (cur.resumeTextId == null) cur.resumeTextId = r.id;
        // 재개 라우트(resume-queries)와 같은 우선순위: 읽던 장(in_progress · extracted)을 아직 시작하지 않은 장보다 먼저 연다.
        if ((r.status === 'in_progress' || r.status === 'extracted') && cur.inProgressTextId == null) cur.inProgressTextId = r.id;
        enrollmentByBook.set(r.library_book_id, cur);
      }
    }

    books = books.map((b) => {
      // curation_metadata 는 추출 후 제외. 오디오 여부는 위에서 따로 받은 id 집합으로 판정한다.
      const { curation_metadata, ...rest } = b as PublishedBook & {
        curation_metadata?: Record<string, unknown> | null;
      };
      if (curation_metadata?.reader_illustration_assets) illustrationMetadataByBook.set(b.id, curation_metadata);
      const c = curationByBook.get(b.id);
      // 큐레이션 메타: library_books.curation_metadata(공개 RLS) 우선,
      // 없으면 library_seed_catalog(admin/curator 전용 RLS) fallback.
      const lbMeta = curation_metadata ?? null;
      const cm = (lbMeta ?? c?.curation_meta) as
        | {
            synopsis_ko?: string;
            learning_value?: string;
            themes?: string[];
            est_basis?: string;
            est_cefr?: string;
            age_band?: string;
            genre_norm?: string;
          }
        | null
        | undefined;
      const popularityRank =
        (typeof lbMeta?.popularity_rank === 'number'
          ? (lbMeta.popularity_rank as number)
          : null) ??
        c?.popularity_rank ??
        null;
      const descriptionEn =
        (typeof lbMeta?.description === 'string' ? (lbMeta.description as string) : null) ??
        c?.description ??
        null;
      // v06.34 — enrollment 상태 + CTA 결정
      const e = enrollmentByBook.get(b.id) ?? null;
      let enrollState: 'not_enrolled' | 'enrolled' | 'in_progress' | 'completed' = 'not_enrolled';
      let ctaHref = `/library/books/${b.id}`;
      // 미등록 — 목적지(도서 입구)에서 「내 학습에 추가」로 시작한다. 그 행동을 이름에 드러낸다(E03 #7).
      let ctaLabel = '미리보고 내 학습에 추가';
      let progressPct = 0;
      if (e && e.total > 0) {
        progressPct = Math.round((e.completed / e.total) * 100);
        if (e.completed >= e.total) {
          enrollState = 'completed';
          ctaLabel = '다시 학습';
          ctaHref = `/text/${e.firstTextId}?mode=read`;
        } else if (e.inProgressTextId || e.completed > 0 || e.resumeTextId !== e.firstTextId) {
          enrollState = 'in_progress';
          ctaLabel = '이어서 학습';
          ctaHref = `/text/${e.inProgressTextId ?? e.resumeTextId ?? e.firstTextId}?mode=read`;
        } else {
          enrollState = 'enrolled';
          ctaLabel = '학습 시작';
          ctaHref = `/text/${e.firstTextId}?mode=read`;
        }
      }
      return {
        ...rest,
        word_set_count: countsByBook.get(b.id) ?? 0,
        has_audio: audioBookIds.has(b.id),
        popularity_rank: popularityRank,
        synopsis_ko: cm?.synopsis_ko ?? null,
        learning_value: cm?.learning_value ?? null,
        themes: cm?.themes ?? null,
        est_basis: cm?.est_basis ?? null,
        est_cefr: cm?.est_cefr ?? null,
        age_band: cm?.age_band ?? null,
        genre_norm: typeof cm?.genre_norm === 'string' ? cm.genre_norm : null,
        // 챕터 난이도 분포 — 책 라벨이 가리는 쉬운 챕터를 카탈로그에서 보이게 한다.
        chapter_v_hist:
          (lbMeta?.['chapter_v_hist'] as Record<string, number> | undefined) ?? null,
        description_en: descriptionEn,
        enrollment_state: enrollState,
        progress_pct: progressPct,
        cta_href: ctaHref,
        cta_label: ctaLabel,
      };
    });
  }

  // ── 만화 (CCP) — 카탈로그 1회로 히어로 + 도서 카드 포맷 배지를 함께 처리 ──
  //   조회는 lib/comic/catalog.ts 단일 출처(만화 탭 /comics 와 공유).
  //   히어로 route 분기: 등록 → /text/[textId]/comic · 미등록 → 도서 상세(등록 흐름)
  //   커버는 실제로 그려지는 히어로 N개만 (커버 1장 = 전권 payload — lib/comic/catalog.ts 주석 참조)
  const comicCatalog = await fetchComicCatalog(client, { coverLimit: HERO_N });
  // 히어로도 구간 서가를 따른다 — 서가에서 빠진(또는 기본 목록에서 숨긴) 책은 히어로에 올리지 않는다.
  const heroAllowed = audienceBand
    ? new Set(books.filter((b) => !(b as { shelf_hidden?: boolean }).shelf_hidden).map((b) => b.id))
    : null;
  const comicHeroes: ComicHeroItem[] = comicCatalog
    .filter((c) => heroAllowed === null || heroAllowed.has(c.bookId))
    .slice(0, HERO_N)
    .map((c) => {
    const e = enrollmentByBook.get(c.bookId);
    return {
      bookId: c.bookId,
      title: c.title,
      author: c.author,
      vLevel: c.vLevel,
      panelsTotal: c.panelsTotal,
      coverArt: c.coverArt,
      href: e ? `/text/${e.resumeTextId ?? e.firstTextId}/comic` : `/comics/adapted/${c.bookId}`,
      enrolled: !!e,
    };
  });

  // 포맷 배지/필터/상세 시트 CTA — 히어로 상한과 무관하게 전량 필요.
  //   같은 카탈로그를 재사용하므로 추가 쿼리 없음.
  const comicBookIds = comicBookIdsOf(comicCatalog);
  if (comicBookIds.size > 0) {
    // 만화 진도 — 본문 진도(texts.status)와 분리 회계라 별도 조회(설계서 R1·R2).
    const comicProgress = new Map<string, { pct: number; completed: boolean }>();
    if (user) {
      const panelsByBook = new Map(comicCatalog.map((c) => [c.bookId, c.panelsTotal]));
      let prog: unknown[] | null = null;
      try {
        prog = await pagedSelectIn(
          Array.from(comicBookIds),
          (chunk, from, to) => client
            .from('comic_read_progress')
            .select('library_book_id, last_index, panels_total, completed_at')
            .in('library_book_id', chunk)
            .order('library_book_id')
            .range(from, to),
          '만화별 학습 진행',
        );
      } catch {
        progressUnavailable = true;
      }
      for (const r of (prog ?? []) as Array<{
        library_book_id: string;
        last_index: number | null;
        panels_total: number | null;
        completed_at: string | null;
      }>) {
        const completed = r.completed_at != null;
        const total = panelsByBook.get(r.library_book_id) || (r.panels_total ?? 0);
        const pct = completed
          ? 100
          : total > 0
            ? Math.min(100, Math.round(((r.last_index ?? 0) / total) * 100))
            : 0;
        comicProgress.set(r.library_book_id, { pct, completed });
      }
    }

    books = books.map((b) => {
      if (!comicBookIds.has(b.id)) return b;
      const e = enrollmentByBook.get(b.id);
      const cp = comicProgress.get(b.id);
      return {
        ...b,
        has_comic: true,
        comic_href: e
          ? `/text/${e.resumeTextId ?? e.firstTextId}/comic`
          : `/comics/adapted/${b.id}`,
        comic_progress_pct: cp?.pct ?? 0,
        comic_completed: cp?.completed ?? false,
      };
    });
  }

  books = books.map(book => ({ ...book, illustration: reviewedBookIllustrationStatus(book.id, book.chapter_count) }));
  // 서가에 보이는 책만 센다 — shelf_hidden(고등·일반의 kids, 검색으로만 열림)은 빼야 목록 수와 맞는다
  const totalBooks = books.filter((b) => !(b as { shelf_hidden?: boolean }).shelf_hidden).length;
  const myCount = books.filter(
    (b) =>
      b.enrollment_state === 'enrolled' ||
      b.enrollment_state === 'in_progress' ||
      b.enrollment_state === 'completed',
  ).length;
  const inProgressCount = books.filter((b) => b.enrollment_state === 'in_progress').length;

  const progressNote = progressUnavailable ? (
    <div
      role="status"
      data-testid="books-progress-unavailable"
      className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--r-md)] border border-[var(--bd)] bg-[var(--bg)] px-4 py-3"
    >
      <p className="m-0 break-keep font-body text-[13px] text-[var(--t2)]">
        내 학습 진행을 불러오지 못했어요 — 진행이 사라진 게 아니에요. 아래 책들의 진행 표시는 지금 정확하지 않아요.
      </p>
      <a
        href="/library/books"
        data-testid="books-progress-reload"
        className="inline-flex min-h-[44px] items-center rounded-[var(--r-sm)] border border-[var(--bd)] px-4 font-display text-[13px] font-[600] text-[var(--t1)] transition-colors duration-[var(--dur-quick)] hover:border-[var(--p)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)] focus-visible:ring-offset-2"
      >
        다시 불러오기
      </a>
    </div>
  ) : null;

  const hero = (
    <header className="books-page-heading">
      <div>
        <h1>도서</h1>
        <p className="break-keep">읽고 싶은 이야기에서, 나의 영어로.</p>
      </div>
      <nav aria-label="도서 보기" className="books-page-heading__nav">
        <a href="/library/books" aria-current={!showAll ? 'page' : undefined}>추천</a>
        <a href={showAll ? '#browse' : '/library/books?show=all'} aria-current={showAll ? 'page' : undefined}>
          전체 도서{totalBooks > 0 && <span>{totalBooks}</span>}
        </a>
        {myCount > 0 && !progressUnavailable && (
          <a href="/library/books?enroll=mine">내 학습 <span>{inProgressCount > 0 ? `${inProgressCount}권 읽는 중` : `${myCount}권`}</span></a>
        )}
      </nav>
    </header>
  );
  // 미취학·초등 학습자 — 이 구간의 「두 가지 읽기」 두 줄(그 밖의 구간·비로그인은 아무것도 그리지 않는다).
  // 숫자는 진열된 책을 센 값이다 — 「전체 도서 n」과 같은 정의(6막 2차 N2). 합 = 전체 도서.
  const ceiling = audienceBand ? childLevelCeiling(audienceBand) : null;
  const readingLines =
    ceiling !== null && !catalogFailed ? (
      <BandReadingLines
        band={audienceBand}
        lines={shelfReadingLines(
          countShelfReadingKinds(
            books.filter((b) => !(b as { shelf_hidden?: boolean }).shelf_hidden),
            ceiling,
            (b) => b.readable_from_v,
            (b) => readAlongByBook.get(b.id)?.v,
            (b) => readAlongByBook.get(b.id)?.newWords,
          ),
        )}
      />
    ) : null;
  const header = (
    <>
      {hero}
      {progressNote}
    </>
  );
  const feature = comicHeroes.length > 0 ? <ComicHeroCard items={comicHeroes} /> : null;
  return (
    <Screen width="shelf" background="bg2" padX="md">
      <div data-shelf-wide className="books-reference-page flex flex-col gap-5 py-6 md:py-8">
        {/* 「아직 없다」와 「못 읽었다」를 가른다 — 조회가 실패했을 때 빈 서가를 보여 주면
            학습자는 재고가 없다고 읽고 돌아오지 않는다(`ComicsBrowser` 와 같은 규칙). */}
        {catalogFailed ? (
          <>{header}{feature}
          <ShelfEmptyState
            tone="error"
            title="지금 도서 목록을 불러오지 못했어요"
            body="서가가 빈 게 아니라 목록을 읽는 데 실패했어요. 새로고침하면 대개 돌아오고, 그동안 짧은 글로 읽는 길은 열려 있어요."
            ctaHref="/library/scripts"
            ctaLabel="짧은 글 보러 가기"
          />
          </>
        ) : (
          <BooksExplorer
            books={books}
            showcase={reviewedBookShowcase(books.filter(book => !(book as { shelf_hidden?: boolean }).shelf_hidden).map(book => book.id), illustrationMetadataByBook)}
            userVLevel={userVLevel}
            userDiagnosed={userDiagnosed}
            userMastery={userMastery}
            showAll={showAll}
            header={header}
            lead={readingLines}
            feature={feature}
          />
        )}
        <div className="books-reading-guide"><FlowGate kind="library" /></div>
      </div>
    </Screen>
  );
}
