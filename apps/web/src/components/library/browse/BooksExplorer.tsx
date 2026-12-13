// apps/web/src/components/library/browse/BooksExplorer.tsx
//
// 라이브러리 도서 탐색 오케스트레이터.
//   ① Spotlight  — 추천 상위 한 권의 표지와 소개, 추천 도서 선반
//   ② Rails      — 이어서 학습 · 지금 딱 맞아요(i+1) · 인기 (조건부)
//   ③ Browse     — FilterBar + 반응형 그리드 (전체, 필터/정렬 반응형)
// 추천 점수는 recommend-books.ts (TS 순수 함수)로 클라 useMemo 계산 — 마이그레이션 없음.
//
// ── 왜 필터·정렬·펼친 만큼이 주소에 실리나 (실측 2026-09-05) ─────────────
// 전부 `useState` 였다. 그래서 필터 6종과 정렬을 걸고 「60권 더 보기」를 세 번 눌러
// 180장을 편 뒤 시트의 CTA 로 나갔다 돌아오면 **조건이 전부 초기화**됐고, 스크롤 복원은
// 훨씬 짧아진 문서 위에 떨어졌다. 312권 카탈로그에서 고르던 자리를 매번 다시 만들어야
// 했다 — 새로고침·공유·새 탭도 같았다(조건이 어디에도 안 적혀 있었으니까).
// 규칙과 "왜 `router.replace` 가 아니라 `history.replaceState` 인가" 는
// `lib/library/shelf-url-state.ts` 머리 주석이 단일 출처다(만화 서가·단어장과 공유).

'use client'

import { useCallback, useMemo, useState, useTransition, type ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { BookOpen, Compass, PlayCircle, TrendingUp } from 'lucide-react'
import { Gwonjeom } from '@/components/ui/press/Gwonjeom'

import { LibraryGrid } from '@/components/library/LibraryGrid'
import { Dialog } from '@/components/ui/Dialog'
import {
  NetflixDetailSheet,
  type DetailVariant,
} from '@/components/library/shared/NetflixDetailSheet'
import { SpotState } from '@/components/ui/SpotState'
import { createClient } from '@/lib/supabase/client'
import { unenrollBook } from '@/lib/library/enroll'
import {
  readEnumParam,
  readIntParam,
  useShelfUrlState,
} from '@/lib/library/shelf-url-state'
import { toBookDetailVariant } from '@/lib/library/book-detail-variant'
import { countReadableChapters, judgeIPlusOne } from '@/lib/library/i-plus-one'
import {
  AGE_BANDS,
  GENRE_BUCKETS,
  LENGTH_BUCKETS,
  V_BANDS,
  ageBandOf,
  bucketOf,
  lengthBucket,
  vBandOf,
  type AgeBand,
  type GenreBucket,
  type LengthBucket,
  type VBand,
} from '@/lib/library/genres'
import {
  rankBooks,
  rankStartHereBooks,
  scoreBook,
  topRecommended,
  type UserMastery,
} from '@/lib/library/recommend-books'
import { withinRung } from '@/lib/library/band-shelf-catalog'
import type { PublishedBook } from '@/lib/library/published-book'
import type { BookShowcaseImage } from '@/lib/reader/reviewed-book-illustrations'

import { BookGridCard } from './BookGridCard'
import { BookShelfRail } from './BookShelfRail'
import { BookSpotlight } from './BookSpotlight'
import {
  BookFilterBar,
  EMPTY_FILTERS,
  type BookFilters,
  type BookSort,
  type EnrollFilter,
} from './BookFilterBar'
import { BookQuickPicks } from './BookQuickPicks'

const SPOTLIGHT_N = 10
const RAIL_N = 12

/**
 * 전체 탐색 그리드를 **한 번에 몇 장까지 그릴 것인가.**
 *
 * ── 왜 상한이 필요한가 (실측 2026-08-30) ────────────────────────────────
 * 상한이 없을 때 이 화면의 HTML 은 **1.79MB** 였고, 그중 79%(1.42MB)가 발행 316권을
 * 전부 서버 렌더한 카드 DOM 이었다(RSC 데이터는 367KB 로 오히려 작다 — 무게는 데이터가
 * 아니라 **그린 결과**다). 카드 한 장이 약 4.5KB 이므로 이 비용은 카탈로그와 함께
 * **선형으로** 자란다. 발행 대기가 303권 더 있으니 그대로 두면 곧 3MB 를 넘긴다.
 *
 * 학습자 쪽 근거가 같은 방향을 가리킨다 — 316장을 한 화면에 쏟는 것은 고르기를 돕지
 * 않는다(Cognitive Load · Progressive Disclosure). 그래서 **자르는 대신 접는다**:
 * 처음 60장을 그리고, 더 보고 싶은 사람만 60장씩 편다.
 *
 * ⚠️ 추천 레일·스포트라이트는 건드리지 않는다. 그쪽은 이미 상한이 있고(SPOTLIGHT_N·RAIL_N),
 *    "무엇을 먼저 볼지" 를 파는 자리라 접으면 화면의 목적이 사라진다.
 *
 * ⚠️ **접는 것만으로는 안 된다.** 처음 이 상한을 넣었을 때 `33-public-surface` 의
 *    "sitemap 이 알린 주소가 링크로 닿는다" 가 깨졌다 — 316권 중 256권이 화면 어디에서도
 *    링크로 닿지 않는 고아가 됐다. sitemap 에 있는 것과 사이트 안에서 닿는 것은 다른 문제고,
 *    이 저장소는 이미 "검색에 알렸지만 아무도 안 본 화면" 의 값을 치렀다.
 *    그래서 **`?show=all` 이라는 진짜 주소**를 함께 판다 — 버튼(JS·점진)과 별개로
 *    링크(무JS·크롤러) 한 줄이 전량으로 가는 길을 연다. 눌러서 볼 수 있는 것만 알린다.
 *
 * 60인 이유: 가장 넓은 뷰(xl, 6열)에서 10줄이다 — 한 번 더 누르기 전에 스크롤로
 * 충분히 훑을 분량이면서, 초기 HTML 을 약 0.5MB 안에 둔다.
 */
const GRID_PAGE = 60

/** `?show=all` — 전량을 서버에서 그리는 주소. 링크로 닿는 길이자 무JS 폴백. */
export const SHOW_ALL_PARAM = 'show'
export const SHOW_ALL_VALUE = 'all'

/**
 * 주소에 실리는 탐색 조건. **닫힌 열거형만** 검증해 읽는다 — 손으로 고친 주소나
 * 낡은 공유 링크가 화면을 깨지 않게, 모르는 값은 조용히 `null` 로 떨어뜨린다
 * (`readEnumParam` 의 계약).
 *
 * 자유 문자열은 두 개뿐이고 둘 다 그럴 수밖에 없다 — `q`(검색어)는 사람이 친 것이고,
 * `theme`(주제)는 큐레이션 데이터에서 나온다. 맞는 것이 없으면 결과 0이 되지만,
 * 그 자리에는 이미 「필터 초기화」 버튼이 있다.
 */
const ENROLL_KEYS = ['mine', 'in_progress', 'completed'] as const
/** 화면이 실제로 제공하는 적합도 칩 3종(`BookFilterBar.FIT_OPTIONS`)과 같아야 한다. */
const FIT_KEYS = ['ideal', 'challenge', 'easy'] as const
const SORT_KEYS = ['recommended', 'easy', 'hard', 'short', 'popular', 'new'] as const

function readFilters(searchParams: ReturnType<typeof useShelfUrlState>['searchParams']): BookFilters {
  return {
    search: searchParams?.get('q') ?? '',
    illustration: readEnumParam(searchParams, 'illustration', ['available', 'complete', 'in_progress'] as const),
    enroll: readEnumParam<EnrollFilter>(searchParams, 'enroll', ENROLL_KEYS),
    fit: readEnumParam<(typeof FIT_KEYS)[number]>(searchParams, 'fit', FIT_KEYS),
    vBand: readEnumParam<VBand>(searchParams, 'v', V_BANDS.map((b) => b.key)),
    genre: readEnumParam<GenreBucket>(searchParams, 'genre', GENRE_BUCKETS.map((g) => g.key)),
    theme: searchParams?.get('theme') || null,
    age: readEnumParam<AgeBand>(searchParams, 'age', AGE_BANDS.map((a) => a.key)),
    length: readEnumParam<LengthBucket>(searchParams, 'len', LENGTH_BUCKETS.map((l) => l.key)),
    audioOnly: searchParams?.get('audio') === '1',
    comicOnly: searchParams?.get('comic') === '1',
    readableChaptersOnly: searchParams?.get('readable') === '1',
  }
}

interface Props {
  books: PublishedBook[]
  showcase?: BookShowcaseImage[]
  userVLevel: number
  /** 진단 완료 여부 — 미지정이면 userVLevel>=1 로 추정 */
  userDiagnosed?: boolean
  userMastery: UserMastery
  /** `?show=all` 로 들어왔는가 — 그러면 전체 탐색 그리드를 처음부터 전량 그린다. */
  showAll?: boolean
  header?: ReactNode
  feature?: ReactNode
  /** 히어로보다 먼저 보일 줄(어린이 구간 「두 가지 읽기」 — 6막 2차 N3) */
  lead?: ReactNode
}

function nullsLast(a: number | null | undefined, b: number | null | undefined, dir: 1 | -1) {
  const av = a ?? null
  const bv = b ?? null
  if (av === null && bv === null) return 0
  if (av === null) return 1
  if (bv === null) return -1
  return (av - bv) * dir
}

/** 삽화가 확인된 그림책을 먼저 두고, 같은 묶음 안에서는 작은 popularity_rank 를 앞세운다. */
function compareIllustratedPopularity(a: PublishedBook, b: PublishedBook) {
  const illustrated = Number(b.is_picture_book === true) - Number(a.is_picture_book === true)
  return illustrated || nullsLast(a.popularity_rank, b.popularity_rank, 1)
}

export function BooksExplorer({ books: catalog, showcase = [], userVLevel, userDiagnosed, userMastery, showAll = false, header, feature, lead }: Props) {
  const router = useRouter()
  const diagnosed = userDiagnosed ?? userVLevel >= 1
  const ctx = useMemo(() => ({ userVLevel, userMastery }), [userVLevel, userMastery])

  // 고르던 자리는 주소가 기억한다 — 상세로 나갔다 돌아와도, 새로고침해도, 링크를 받아도 같다.
  const { searchParams, setParams } = useShelfUrlState()

  const [filters, setFiltersState] = useState<BookFilters>(() => readFilters(searchParams))
  // 구간 서가(지시함 ⑩-2) — shelf_hidden 책(고등·일반의 kids)은 기본 목록에서 빼고, 검색어가 있을 때만 연다.
  const searching = filters.search.trim() !== ''
  const books = useMemo(() => (searching ? catalog : catalog.filter((b) => !b.shelf_hidden)), [catalog, searching])
  const [sort, setSortState] = useState<BookSort>(
    () => readEnumParam<BookSort>(searchParams, 'sort', SORT_KEYS) ?? 'popular',
  )
  const [detail, setDetail] = useState<DetailVariant | null>(null)
  const [unenrollPending, startUnenroll] = useTransition()
  const [unenrollConfirm, setUnenrollConfirm] = useState<PublishedBook | null>(null)
  const [unenrollError, setUnenrollError] = useState<string | null>(null)
  /**
   * 전체 탐색 그리드에 지금 그려 둔 장수 (GRID_PAGE 주석 참조).
   *
   * `pageBase` 는 **조건이 바뀌면 돌아갈 자리**이고, 초기값은 주소가 정한다 —
   * 둘을 한 변수로 쓰면 `?n=180` 으로 들어온 사람이 칩 하나를 눌러도 180장이 그대로
   * 남는다(펼침은 *그 목록에 대한* 선택이므로 조건이 바뀌면 접혀야 한다).
   */
  const pageBase = showAll ? books.length : GRID_PAGE
  const [shown, setShown] = useState(() =>
    showAll ? books.length : readIntParam(searchParams, 'n', books.length) ?? GRID_PAGE,
  )

  /**
   * 조건 한 벌을 주소에 받아 적는다. `n` 은 함께 지운다 — 조건이 바뀌면 펼친 만큼도
   * 초기화되므로(아래 `conditionKey`), 주소에 남겨 두면 상태와 주소가 어긋난다.
   * 기본값(`sort=recommended`·빈 필터)은 안 적는다 — 주소는 "기본과 다른 것" 만 말한다.
   */
  const writeConditionParams = useCallback(
    (f: BookFilters, s: BookSort) => {
      setParams({
        q: f.search || null,
        illustration: f.illustration,
        enroll: f.enroll,
        fit: f.fit,
        v: f.vBand,
        genre: f.genre,
        theme: f.theme,
        age: f.age,
        len: f.length,
        audio: f.audioOnly,
        comic: f.comicOnly,
        readable: f.readableChaptersOnly,
        sort: s === 'popular' ? null : s,
        n: null,
      })
    },
    [setParams],
  )

  const applyFilters = useCallback(
    (next: BookFilters) => {
      setFiltersState(next)
      writeConditionParams(next, sort)
    },
    [sort, writeConditionParams],
  )
  const patchFilters = useCallback(
    (patch: Partial<BookFilters>) => {
      applyFilters({ ...filters, ...patch })
    },
    [applyFilters, filters],
  )
  const applySort = useCallback(
    (next: BookSort) => {
      setSortState(next)
      writeConditionParams(filters, next)
    },
    [filters, writeConditionParams],
  )
  const showMore = useCallback(() => {
    const next = shown + GRID_PAGE
    setShown(next)
    setParams({ n: next })
  }, [setParams, shown])

  // 조건이 바뀌면 펼친 만큼을 되돌린다 — 안 그러면 200장을 펼쳐 둔 채 필터를 바꿨을 때
  // 새 결과 200장이 그대로 쏟아진다(펼침은 **그 목록에 대한** 선택이지 화면의 설정이 아니다).
  //
  // 세터를 감싸지 않고 **렌더 중 조정**을 쓴다(React 공식 패턴). 지금 조건을 바꾸는 곳이
  // 다섯 군데(빠른선택·필터·정렬·초기화·빈결과 초기화)라, 세터마다 리셋을 심으면
  // 하나를 빠뜨리는 순간 조용히 어긋난다 — 그 버그는 눈에 잘 띄지도 않는다.
  // ⚠️ `showAll` 도 키에 넣는다. `?show=all` 링크는 **클라이언트 이동**이라 컴포넌트가
  //    다시 마운트되지 않고, 그러면 위 `useState` 초기화가 다시 돌지 않는다 —
  //    props 만 true 로 바뀌고 `shown` 은 60에 머문다. 실측 2026-08-30: 링크를 눌러도
  //    카드가 안 늘고 "더 보기" 가 그대로 남아 있었다(새로고침으로 열면 멀쩡했다 —
  //    그래서 크롤러와 무JS 에서는 동작하고 **사람이 누를 때만** 안 되는 상태였다).
  const conditionKey = `${showAll}|${sort}|${JSON.stringify(filters)}`
  const [lastConditionKey, setLastConditionKey] = useState(conditionKey)
  if (conditionKey !== lastConditionKey) {
    setLastConditionKey(conditionKey)
    setShown(pageBase)
  }

  // 점수 + 사유 (전체 도서 1회) — rail/그리드/추천정렬 공용.
  const reasonsByBook = useMemo(() => {
    const m = new Map<string, string[]>()
    for (const b of books) m.set(b.id, scoreBook(b, ctx).reasons)
    return m
  }, [books, ctx])

  // 스포트라이트 — For You 상위 N.
  const spotlight = useMemo(() => topRecommended(books, ctx, SPOTLIGHT_N), [books, ctx])

  // Rails.
  const continueBooks = useMemo(
    () =>
      books
        .filter((b) => b.enrollment_state === 'in_progress')
        .sort((a, b) => (b.progress_pct ?? 0) - (a.progress_pct ?? 0)),
    [books],
  )
  const justRight = useMemo(() => {
    if (!diagnosed) return []
    const ideal = books.filter(
      (b) => judgeIPlusOne(b.lexical_coverage, userVLevel, b.is_picture_book)?.tier === 'ideal',
    )
    return rankBooks(ideal, ctx)
      .slice(0, RAIL_N)
      .map((r) => r.book)
  }, [books, ctx, diagnosed, userVLevel])
  // "이 책은 여기부터" — 선정·정렬 규칙은 recommend-books.ts 가 단일 출처.
  //   컴포넌트에 인라인으로 두면 회귀를 테스트로 잡을 수 없다.
  const startHere = useMemo(
    () => rankStartHereBooks(books, ctx).slice(0, RAIL_N),
    [books, ctx],
  )

  const popular = useMemo(
    () =>
      books.filter(book => !book.is_picture_book && book.popularity_rank != null)
        .sort((a, b) => nullsLast(a.popularity_rank, b.popularity_rank, 1))
        .slice(0, RAIL_N),
    [books],
  )

  // 진단한 학습자에게는 칸 + 1 위의 책을 빼고 세운다 — V4 학습자의 첫 줄이 V8·V9 희곡으로 시작하던 결함(6막 2차 N1).
  const illustrated = useMemo(
    () => withinRung(rankBooks(books.filter(book => book.illustration), ctx).map(row => row.book), diagnosed ? userVLevel : null, book => book.readable_from_v ?? book.book_v_level).slice(0, RAIL_N),
    [books, ctx, diagnosed, userVLevel],
  )
  const shortBooks = useMemo(() => rankBooks(books.filter(book => lengthBucket(book.reading_minutes) === 'short'), ctx).map(row => row.book).slice(0, RAIL_N), [books, ctx])

  function browseCategory(patch: Partial<BookFilters>) {
    applyFilters({ ...EMPTY_FILTERS, ...patch })
    requestAnimationFrame(() => document.getElementById('browse')?.scrollIntoView({ behavior: 'instant', block: 'start' }))
  }

  // Facets — 실재하는 값만 칩 노출.
  const facets = useMemo(() => {
    const vbSet = new Set<VBand>()
    const genreSet = new Set<GenreBucket>()
    const ageSet = new Set<AgeBand>()
    const lengthSet = new Set<LengthBucket>()
    const themeFreq = new Map<string, number>()
    let hasAudio = false
    let hasComic = false
    let hasEnrollments = false
    let hasReadableChapters = false
    for (const b of books) {
      const vb = vBandOf(b.book_v_level)
      if (vb) vbSet.add(vb)
      genreSet.add(bucketOf(b.genre_norm))
      const ab = ageBandOf(b.age_band)
      if (ab) ageSet.add(ab)
      const lb = lengthBucket(b.reading_minutes)
      if (lb) lengthSet.add(lb)
      for (const th of b.themes ?? []) themeFreq.set(th, (themeFreq.get(th) ?? 0) + 1)
      if (b.has_audio) hasAudio = true
      if (b.has_comic) hasComic = true
      if (b.enrollment_state && b.enrollment_state !== 'not_enrolled') hasEnrollments = true
      if ((countReadableChapters(b.chapter_v_hist, userVLevel)?.count ?? 0) > 0)
        hasReadableChapters = true
    }
    // tie-break 은 code-unit 비교 (localeCompare 는 Node↔브라우저 collation 차이로
    // 주제 순서가 엇갈려 hydration mismatch 유발 — 주제 상시 노출 후 표면화).
    const themes = Array.from(themeFreq.entries())
      .sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0))
      .map(([t]) => t)
    return {
      vBands: V_BANDS.filter((b) => vbSet.has(b.key)).map((b) => b.key),
      genres: Array.from(genreSet),
      themes,
      ages: AGE_BANDS.filter((a) => ageSet.has(a.key)).map((a) => a.key),
      lengths: LENGTH_BUCKETS.filter((l) => lengthSet.has(l.key)).map((l) => l.key),
      hasAudio,
      hasIllustrations: books.some(book => book.illustration),
      hasComic,
      hasEnrollments,
      hasReadableChapters,
    }
  }, [books, userVLevel])

  // 필터 적용 → 정렬.
  const visible = useMemo(() => {
    const q = filters.search.trim().toLowerCase()
    const filtered = books.filter((b) => {
      if (q) {
        const hay = `${b.title} ${b.author ?? ''}`.toLowerCase()
        if (!hay.includes(q)) return false
      }
      if (filters.enroll) {
        const st = b.enrollment_state ?? 'not_enrolled'
        if (filters.enroll === 'mine' && st === 'not_enrolled') return false
        if (filters.enroll === 'in_progress' && st !== 'in_progress') return false
        if (filters.enroll === 'completed' && st !== 'completed') return false
      }
      if (filters.fit) {
        const tier = judgeIPlusOne(b.lexical_coverage, userVLevel, b.is_picture_book)?.tier
        if (tier !== filters.fit) return false
      }
      if (filters.vBand && vBandOf(b.book_v_level) !== filters.vBand) return false
      if (filters.genre && bucketOf(b.genre_norm) !== filters.genre) return false
      if (filters.theme && !(b.themes ?? []).includes(filters.theme)) return false
      if (filters.age && ageBandOf(b.age_band) !== filters.age) return false
      if (filters.length && lengthBucket(b.reading_minutes) !== filters.length) return false
      if (filters.audioOnly && !b.has_audio) return false
      // 책 라벨이 어려워도 **그 안에 지금 읽을 수 있는 챕터**가 있으면 남긴다.
      if (
        filters.readableChaptersOnly &&
        (countReadableChapters(b.chapter_v_hist, userVLevel)?.count ?? 0) === 0
      )
        return false
      if (filters.comicOnly && !b.has_comic) return false
      if (filters.illustration && (!b.illustration || (filters.illustration !== 'available' && b.illustration.status !== filters.illustration))) return false
      return true
    })

    if (sort === 'recommended') {
      return rankBooks(filtered, ctx).map((r) => r.book)
    }
    const arr = [...filtered]
    switch (sort) {
      case 'easy':
        arr.sort((a, b) => nullsLast(a.book_v_level, b.book_v_level, 1))
        break
      case 'hard':
        arr.sort((a, b) => nullsLast(a.book_v_level, b.book_v_level, -1))
        break
      case 'short':
        arr.sort((a, b) => nullsLast(a.reading_minutes, b.reading_minutes, 1))
        break
      case 'popular':
        arr.sort(compareIllustratedPopularity)
        break
      case 'new':
        arr.sort((a, b) => (b.published_at ?? '').localeCompare(a.published_at ?? ''))
        break
    }
    return arr
  }, [books, ctx, filters, sort, userVLevel])

  function handleUnenroll(book: PublishedBook) {
    setUnenrollError(null)
    setUnenrollConfirm(book)
  }

  function confirmUnenroll() {
    if (!unenrollConfirm) return
    startUnenroll(async () => {
      try {
        await unenrollBook(createClient(), unenrollConfirm.id)
        setUnenrollConfirm(null)
        setDetail(null)
        router.refresh()
      } catch (e) {
        setUnenrollError(`제외하지 못했어요. ${e instanceof Error ? e.message : '잠시 후 다시 시도해 주세요.'}`)
      }
    })
  }

  function openDetail(book: PublishedBook) {
    setDetail(
      toBookDetailVariant(book, userVLevel, {
        onUnenroll: () => handleUnenroll(book),
        unenrollPending,
      }),
    )
  }

  if (books.length === 0) {
    return <>{lead}{header}{feature}<LibraryGrid books={[]} userVLevel={userVLevel} /></>
  }

  const filtering = showAll || Object.values(filters).some((value) => value !== null && value !== false && value !== '')

  return (
    <div className="books-reference" data-filtering={filtering}>
      <div className="books-reference__body flex min-w-0 flex-col gap-8 lg:gap-0">
      {lead && <div className="books-reference__lead">{lead}</div>}
      <div className="books-reference__hero">{header}</div>
      <nav className="book-discovery-categories" aria-label="읽고 싶은 도서 분류">
        <button type="button" aria-pressed={!filtering} onClick={() => { applyFilters(EMPTY_FILTERS); requestAnimationFrame(() => document.querySelector('.books-reference__recommendations')?.scrollIntoView({ behavior: 'instant' })) }}>추천</button>
        <button type="button" aria-pressed={filters.illustration != null} onClick={() => browseCategory({ illustration: 'available' })}>삽화 있는 도서</button>
        <button type="button" aria-pressed={filters.length === 'short'} onClick={() => browseCategory({ length: 'short' })}>짧게 읽기</button>
        {diagnosed && <button type="button" aria-pressed={filters.fit === 'ideal'} onClick={() => browseCategory({ fit: 'ideal' })}>내 수준에 맞게</button>}
        {GENRE_BUCKETS.filter(genre => facets.genres.includes(genre.key)).map(genre => <button key={genre.key} type="button" aria-pressed={filters.genre === genre.key} onClick={() => browseCategory({ genre: genre.key })}>{genre.label}</button>)}
      </nav>
      {!filtering && spotlight[0] && <BookSpotlight books={books} recommended={spotlight[0]} artwork={showcase} onOpen={openDetail} />}
      {feature && <div className="books-reference__comic">{feature}</div>}
      <div className="books-reference__recommendations flex flex-col gap-8">
      {/* 미진단 cold-start 배너 */}
      {!diagnosed && (
        <Link
          href="/diagnostic"
          className="books-fit-invitation flex items-center justify-between gap-3"
        >
          {/* ⚠️ 390px 실측(2026-09-16): 이 줄이 «레벨을 진단하 / 면», «을 추천해드려 / 요.» 로
              **낱말 가운데서 끊겼다.** 원인은 폭이 아니라 `inline-flex` 다 — 문장 안의
              `<strong>` 이 **flex 항목**이 되면서 앞뒤 텍스트와 한 덩어리로 줄바꿈되지 못한다.
              문장에는 flex 를 쓰지 않는다. 아이콘만 인라인으로 띄우고 한글은 `break-keep`(I7). */}
          <span className="font-body text-[12.5px] leading-[1.6] text-[var(--t2)] [word-break:keep-all]">
            <Compass
              size={15}
              aria-hidden
              className="mr-1.5 inline-block align-[-2px] text-[var(--p)]"
            />
            레벨을 진단하면 <strong className="font-[700] text-[var(--t1)]">나에게 딱 맞는 책</strong>을
            추천해드려요.
          </span>
          <span className="shrink-0 font-display text-[12.5px] font-[700] text-[var(--p)]">
            진단 →
          </span>
        </Link>
      )}

      {/* 「나에게 다음 읽을 책」이 먼저 — 이어서 학습·지금 딱 맞아요를 큐레이션 선반보다 위에 둔다. */}
      {/* ② Rails */}
      <BookShelfRail
        title="이어서 학습"
        icon={<PlayCircle size={16} aria-hidden />}
        accent="var(--p)"
        books={continueBooks}
        userVLevel={userVLevel}
        reasonsByBook={reasonsByBook}
        onOpen={openDetail}
      />
      <BookShelfRail
        title="지금 딱 맞아요"
        hint="모르는 단어가 적당해 맥락으로 익히기 좋아요"
        icon={<Gwonjeom size={16} aria-hidden />}
        accent="var(--success)"
        books={justRight}
        userVLevel={userVLevel}
        reasonsByBook={reasonsByBook}
        onOpen={openDetail}
      />
      {/* Curated shelves share the same introduction and preview flow. */}
      <BookShelfRail title="삽화와 함께 읽기" hint="완료·진행 중인 작품을 한눈에" books={illustrated}
        userVLevel={userVLevel} onOpen={openDetail} onBrowse={() => browseCategory({ illustration: 'available' })} />
      <div className="books-reference__section">
        <BookShelfRail title="추천 도서" icon={<BookOpen aria-hidden size={22} />} books={spotlight}
          userVLevel={userVLevel} reasonsByBook={reasonsByBook} onOpen={openDetail} />
      </div>

      {startHere.length > 0 && (
        <BookShelfRail
          title="이 책은 여기부터"
          hint="책 전체는 아직 어렵지만, 지금 읽을 수 있는 장이 있어요"
          icon={<BookOpen size={16} aria-hidden />}
          accent="var(--active)"
          books={startHere}
          userVLevel={userVLevel}
          reasonsByBook={reasonsByBook}
          onOpen={openDetail}
        />
      )}
      <BookShelfRail
        title="짧게 읽고 한 권 완성"
        hint="예상 읽기 시간 1시간 미만"
        books={shortBooks} userVLevel={userVLevel} onOpen={openDetail} onBrowse={() => browseCategory({ length: 'short' })}
      />
      <BookShelfRail
        title="많이 알려진 작품"
        icon={<TrendingUp size={16} aria-hidden />}
        accent="var(--active)"
        books={popular}
        userVLevel={userVLevel}
        reasonsByBook={reasonsByBook}
        onOpen={openDetail}
      />
      </div>

      {/* ③ Browse — 전체 탐색 */}
      {/* id=browse — 서가 머리의 「전체 탐색 ↓」 링크 목적지. scroll-mt 는 고정 헤더(88px)에 제목이 가리지 않게 */}
      <section id="browse" className="books-reference__catalogue flex scroll-mt-[96px] flex-col gap-4" aria-label="전체 도서 탐색">
        <h2 className="font-display text-[15px] font-[700] text-[var(--t1)]">
          전체 탐색 <span className="books-reference__catalogue-count">{books.length}권</span>
        </h2>

        {/* 왼쪽 조건 레일 + 오른쪽 결과 — 참조 tines.com/library 의 「검색·분류 레일 288px + 본문」(1440 실측: 레일 x40 w288,
            본문 x400). 이전에는 조건 8줄(약 630px)이 결과 위를 막아 책 격자가 세 번째 화면에서야 시작했다(y 3137). */}
        <div className="books-reference__catalogue-layout flex flex-col gap-4">
          <aside aria-label="도서 조건" className="lg:sticky lg:top-[88px] lg:max-h-[calc(100dvh-104px)] lg:overflow-y-auto lg:pb-4 lg:pr-1">
            <BookFilterBar
              variant="rail"
              filters={filters}
              onChange={patchFilters}
              sort={sort}
              onSortChange={applySort}
              resultCount={visible.length}
              totalCount={books.length}
              facets={facets}
              diagnosed={diagnosed}
              userVLevel={userVLevel}
              onReset={() => applyFilters(EMPTY_FILTERS)}
            />
          </aside>
          <div className="flex min-w-0 flex-col gap-4">
            <BookQuickPicks
              filters={filters}
              sort={sort}
              diagnosed={diagnosed}
              hasAudio={facets.hasAudio}
              hasComic={facets.hasComic}
              onApply={(f, s) => {
                setFiltersState(f)
                setSortState(s)
                writeConditionParams(f, s)
              }}
            />

            {visible.length === 0 ? (
              <SpotState
                art="search"
                role="status"
                title="조건에 맞는 도서가 없어요"
                secondary={{ label: '필터 초기화', onClick: () => applyFilters(EMPTY_FILTERS) }}
              />
            ) : (
              <>
                <div
                  role="list"
                  // 열 수는 화면 폭이 아니라 결과 칸 폭으로 정한다 — 레일 옆 칸은 1440 에서 약 1000, 1280 에서 약 850 이다.
                  className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-[repeat(auto-fill,minmax(150px,1fr))]"
                >
                  {visible.slice(0, shown).map((book) => (
                    <div role="listitem" key={book.id}>
                      <BookGridCard
                        book={book}
                        userVLevel={userVLevel}
                        reasons={reasonsByBook.get(book.id)}
                        onOpen={openDetail}
                      />
                    </div>
                  ))}
                </div>

                {/* 접힌 나머지 — 몇 권이 더 있는지 **숫자로** 말한다.
                    "더 보기" 만 있으면 얼마나 남았는지 몰라 계속 누를지 판단할 수 없다. */}
                {visible.length > shown && (
                  <div className="flex flex-col items-center gap-2 pt-2">
                    <button
                      type="button"
                      onClick={showMore}
                      className="min-h-11 rounded-[var(--r-md)] border border-[var(--bd)] bg-[var(--bg)] px-5 font-display text-[13px] font-[600] text-[var(--t1)] transition-colors duration-[var(--dur-normal)] ease-[var(--ease)] hover:bg-[var(--bg2)] active:bg-[var(--bg3)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)]"
                    >
                      {Math.min(GRID_PAGE, visible.length - shown)}권 더 보기
                    </button>
                    <p aria-live="polite" className="font-mono text-[11px] text-[var(--t2)]">
                      {shown} / {visible.length}
                    </p>
                    {/* 전량으로 가는 **진짜 주소**. 버튼은 JS 가 있어야 듣지만 이건 링크라
                        크롤러도 따라온다 — sitemap 이 알린 도서가 고아가 되지 않게 하는 길이다
                        (위 GRID_PAGE 주석의 33-public-surface 계약). */}
                    <Link
                      href={`/library/books?${SHOW_ALL_PARAM}=${SHOW_ALL_VALUE}`}
                      className="min-h-11 items-center font-display text-[12px] font-[600] text-[var(--t2)] underline decoration-[var(--bd)] underline-offset-4 transition-colors duration-[var(--dur-normal)] ease-[var(--ease)] hover:text-[var(--t1)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)] inline-flex"
                    >
                      전체 {books.length}권 한 번에 보기
                    </Link>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </section>

      {/* rail/그리드 공용 상세 sheet (spotlight 은 LibraryGrid 자체 sheet) */}
      <NetflixDetailSheet variant={detail} onClose={() => setDetail(null)} />
      {unenrollConfirm && (
        <Dialog
          title="내 학습에서 제외할까요?"
          byline={unenrollConfirm.title}
          size="sm"
          className="book-confirm-sheet"
          closeDisabled={unenrollPending}
          onClose={() => { setUnenrollConfirm(null); setUnenrollError(null) }}
          footer={
            <>
              <button type="button" disabled={unenrollPending} onClick={() => { setUnenrollConfirm(null); setUnenrollError(null) }} className="book-dialog-button book-dialog-button--secondary">취소</button>
              <button type="button" disabled={unenrollPending} onClick={confirmUnenroll} className="book-dialog-button book-dialog-button--danger ml-auto">
                {unenrollPending ? '제외 중…' : '제외하기'}
              </button>
            </>
          }
        >
          <div className="flex flex-col gap-3">
            <p className="break-keep text-sm leading-relaxed text-[var(--t2)]">챕터 진도와 챕터 단어장 구독이 해제돼요. 직접 추가하거나 수정한 단어는 보관함에 남고, 이 책은 언제든 다시 추가할 수 있어요.</p>
            {unenrollError && <p role="alert" className="break-keep text-sm text-[var(--error-ink)]">{unenrollError}</p>}
          </div>
        </Dialog>
      )}
      </div>
    </div>
  )
}
