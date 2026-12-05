// apps/web/src/components/library/vocab/VocabSetGrid.tsx
//
// 실 데이터 기반 공용 단어장 그리드.
// - 검색 / 카테고리 / 정렬 / "내 단어장만" 토글 (클라이언트 인메모리)
// - 카드 미리보기 모달
// - 구독/해지 액션 중앙 관리 — 성공 시 토스트 + /wordvault 진입 유도
// - Optimistic UI: 액션 성공 직후 subscribed 집합 즉시 갱신 (revalidate 와이어링 대기 X)

'use client'

import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from 'react'
import { Search } from 'lucide-react'
import { Gwonjeom } from '@/components/ui/press/Gwonjeom'

import { subscribeSet, unsubscribeSet } from '@/app/(main)/library/vocab/actions'
import type { PublishedVocabSet, RecommendedSet } from '@/lib/library/vocab/queries'
import { rungForSet } from '@/lib/library/vocab/rung'
import {
  ADD_INTENT_PARAM,
  decideAddIntent,
  shelfReturnPathWithAddIntent,
} from '@/lib/library/vocab/add-intent'
import { readEnumParam, useShelfUrlState } from '@/lib/library/shelf-url-state'
import { ShelfEmptyState } from '@/components/library/shared/ShelfEmptyState'
import { track } from '@/lib/analytics/client'
import { AccountGateNotice } from '@/components/auth/AccountGateNotice'

import { CategoryMatrix } from './CategoryMatrix'
import { VOCAB_CATEGORIES, categoryImportance, type VocabCategoryId } from './categories'
import { SubscribeSuccessToast, type SubscribeToastData } from './SubscribeSuccessToast'
import { clearSubscribeToast, rememberSubscribeToast, takeSubscribeToast } from '@/lib/library/vocab/pending-toast'
import { describeSubscribeFailure } from './subscribe-outcome'
import { VocabSetCard } from './VocabSetCard'
import { VocabSetCarousel } from './VocabSetCarousel'
import { VocabSetPreviewModal } from './VocabSetPreviewModal'

// 추천 티어 배지 (recommend_word_sets_for_user recommendation_type) — RecommendedSetsSection 정합.
const TIER_BADGE: Record<string, { label: string; bg: string; text: string }> = {
  // bg 는 면 · text 는 그 위 글자 — 채움/틴트별로 잉크를 맞춘다(2026-08-09 axe).
  primary: { label: '메인', bg: 'var(--p)', text: 'var(--on-p)' },
  stretch: { label: '도전', bg: 'var(--active)', text: '#231a09' },
  review: { label: '보강', bg: 'var(--bg3)', text: 'var(--t2)' },
  specialty: { label: '관심', bg: 'var(--info-light)', text: 'var(--info-ink)' },
  etymology: { label: '어원', bg: 'var(--warning-light)', text: 'var(--warning-ink)' },
  topic: { label: '주제', bg: 'var(--bg3)', text: 'var(--t2)' },
  fallback: { label: '추천', bg: 'var(--bg3)', text: 'var(--t2)' },
}

/** 정렬 키 — 닫힌 열거형. 주소에서 읽은 값을 이 목록으로 검증한다(손으로 고친 `?sort=` 방어). */
const SORT_KEYS = ['recommended', 'most_words', 'fewest_words', 'newest'] as const
type SortKey = (typeof SORT_KEYS)[number]

interface Props {
  sets: PublishedVocabSet[]
  subscribedIds: string[]
  /**
   * 서버가 가려낸 담기 부분 성공 세트(구독 행은 있는데 단어 미적재 · `lib/library/vocab/import-pending.ts`). 지역 구독 상태에서 빼고
   * 「다시 담기」 목록에 둔다 — 그 세션의 부분 성공과 같은 상태라 같은 단추(추가)가 subscribeSet 을 다시 부른다(구독 upsert 는 멱등).
   */
  importPendingIds?: string[]
  isLoggedIn: boolean
  /** 학습자 현재 V-level (진단값). 0=미진단 → 추천 대신 진단 유도. */
  userVLevel: number
  /** 진단 완료 여부 — 미지정이면 userVLevel>=1 로 추정 */
  userDiagnosed?: boolean
  /** recommend_word_sets_for_user RPC 결과 (진단 엔진 · 티어·사유). 미진단 시 빈 배열. */
  recommended: RecommendedSet[]
  /** 추천(프로필 · RPC) 조회가 **실패**했다 — 빈 추천 · 미진단과 다르게 말한다(진단 유도를 띄우지 않는다). */
  recommendedFailed?: boolean
}

export function VocabSetGrid({ sets, subscribedIds, importPendingIds = [], isLoggedIn, userVLevel, userDiagnosed, recommended, recommendedFailed = false }: Props) {

  // Optimistic subscribed set — 서버 액션 성공 시 즉시 반영. 부분 성공 세트는 구독 중으로 올리지 않는다(아래 importPending 주석)
  const [subscribed, setSubscribed] = useState<Set<string>>(() => {
    const pending = new Set(importPendingIds)
    return new Set(subscribedIds.filter((id) => !pending.has(id)))
  })

  /**
   * 고르던 자리(카테고리·검색어·정렬·내 것만)는 **주소가 기억한다.**
   * 왜 로컬 상태와 주소를 함께 쓰는지는 `lib/library/shelf-url-state.ts` 머리 주석.
   */
  const { searchParams, setParams } = useShelfUrlState()
  const [category, setCategoryState] = useState<VocabCategoryId>(
    () =>
      readEnumParam<VocabCategoryId>(
        searchParams,
        'cat',
        VOCAB_CATEGORIES.map((c) => c.id)
      ) ?? 'all'
  )
  const [query, setQueryState] = useState(() => searchParams?.get('q') ?? '')
  const [sort, setSortState] = useState<SortKey>(
    () => readEnumParam<SortKey>(searchParams, 'sort', SORT_KEYS) ?? 'recommended'
  )
  const [mineOnly, setMineOnlyState] = useState(() => searchParams?.get('mine') === '1')

  // 상태를 바꾸는 곳마다 주소를 함께 쓴다 — 세터를 감싸 두면 빠뜨릴 자리가 없다.
  const setCategory = useCallback(
    (v: VocabCategoryId) => {
      setCategoryState(v)
      setParams({ cat: v === 'all' ? null : v })
    },
    [setParams]
  )
  const setQuery = useCallback(
    (v: string) => {
      setQueryState(v)
      setParams({ q: v.trim() || null })
    },
    [setParams]
  )
  const setSort = useCallback(
    (v: SortKey) => {
      setSortState(v)
      setParams({ sort: v === 'recommended' ? null : v })
    },
    [setParams]
  )
  const setMineOnly = useCallback(
    (v: boolean) => {
      setMineOnlyState(v)
      setParams({ mine: v ? '1' : null })
    },
    [setParams]
  )
  /** 0건을 만든 조건을 한 번에 되돌린다 — 빈 상태의 「필터 초기화」. */
  const resetFilters = useCallback(() => {
    setCategoryState('all')
    setQueryState('')
    setSortState('recommended')
    setMineOnlyState(false)
    setParams({ cat: null, q: null, sort: null, mine: null })
  }, [setParams])
  const [previewing, setPreviewingState] = useState<PublishedVocabSet | null>(null)
  const [pendingId, setPendingId] = useState<string | null>(null)
  const [errors, setErrors] = useState<Record<string, string | null>>({})
  // 담기 성공 토스트 — 서버 액션의 revalidatePath 가 이 그리드를 리마운트해도 살아남게 모듈 기억에서 되찾는다(lib/library/vocab/pending-toast.ts).
  const [toast, setToast] = useState<SubscribeToastData | null>(() => takeSubscribeToast())
  /**
   * 구독 행은 기록됐는데 단어 적재만 끝내지 못한 세트(부분 성공). 지역 구독 상태는 올리지 않는다 — 그래야 같은 단추(추가)가
   * subscribeSet 을 다시 불러 단어 담기만 다시 한다(구독 upsert 는 멱등). 「다시 담기」 단추도 같은 핸들러를 부른다.
   */
  const [importPending, setImportPending] = useState<Set<string>>(() => new Set(importPendingIds))

  const [, startTransition] = useTransition()
  // J02 — 비로그인 담기: 로그인으로 바로 보내지 않고 이 서가 위에서 이유를 보여 준다. 복귀 주소는 지금 필터·검색 그대로.
  const [gate, setGate] = useState<{ returnTo: string; trigger: HTMLElement | null } | null>(null)

  /*
    선택 퍼널 — **분모만 수집한다.**

    구독은 `user_word_set_subscriptions` 에 행이 남으므로 파생할 수 있다(수집하지 않는다 —
    `lib/admin/retention-math.ts` 의 "수집기 대신 계산기"). 반면 "서가에 왔다" 와
    "한 권을 열어 봤다" 는 어떤 테이블에도 흔적이 없어, 없으면 전환율의 분모가 영원히 없다.

    2026-08-31 — 이 서가를 브랜딩해 놓고도 **그것이 선택을 바꿨는지 물을 수단이 없었다.**
  */
  useEffect(() => {
    track({ name: 'catalog_viewed', props: { volumes: sets.length } })
    // 서가 진입 1회만 — 필터·검색으로 목록이 바뀔 때마다 세면 분모가 부풀려진다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  /** 미리보기 열기 — 여는 자리가 하나뿐이라 여기서만 센다. */
  function setPreviewing(set: PublishedVocabSet | null) {
    if (set) {
      const { rung } = rungForSet(set)
      track({
        name: 'volume_previewed',
        props: { step: rung?.step ?? null, hasCover: !!set.coverImageUrl },
      })
    }
    setPreviewingState(set)
  }

  function handleToggle(set: PublishedVocabSet) {
    if (!isLoggedIn) {
      setPreviewingState(null)
      setGate({
        // 추가 의도를 복귀 경로(next)에 실어 — 로그인 뒤 같은 세트를 다시 찾지 않게 한다.
        returnTo: shelfReturnPathWithAddIntent(set.id),
        trigger: typeof document === 'undefined' ? null : (document.activeElement as HTMLElement | null),
      })
      return
    }
    const wasSubscribed = subscribed.has(set.id)
    // v06.34 — 제외 시 confirm (실수 방지)
    if (wasSubscribed) {
      const ok = window.confirm(
        `"${set.title}" 을(를) 내 학습에서 제외할까요?\n` +
          '· 단어장 구독이 해제됩니다.\n' +
          '· 이미 학습한 단어와 학습 기록은 보존됩니다.\n' +
          '· 언제든 다시 추가할 수 있어요.'
      )
      if (!ok) return
    }
    setErrors((m) => ({ ...m, [set.id]: null }))
    setImportPending((s) => {
      if (!s.has(set.id)) return s
      const n = new Set(s)
      n.delete(set.id)
      return n
    })
    setPendingId(set.id)

    startTransition(async () => {
      try {
        if (wasSubscribed) {
          const res = await unsubscribeSet(set.id)
          if (!res.ok) {
            setErrors((m) => ({
              ...m,
              [set.id]:
                res.reason === 'unauthenticated' ? '로그인이 필요해요' : (res.message ?? '실패'),
            }))
            return
          }
          setSubscribed((s) => {
            const n = new Set(s)
            n.delete(set.id)
            return n
          })
        } else {
          const res = await subscribeSet(set.id)
          if (!res.ok) {
            const outcome = describeSubscribeFailure(
              res,
              res.reason === 'unauthenticated'
                ? '로그인이 필요해요'
                : res.reason === 'not_published'
                  ? '게시되지 않은 세트예요'
                  : (res.message ?? '잠시 후 다시 시도해 주세요'),
            )
            setErrors((m) => ({ ...m, [set.id]: outcome.message }))
            // 부분 성공 — 「다시 담기」 를 둔다(자동 재시도 없음). 구독 상태는 올리지 않는다(위 importPending 주석)
            if (outcome.importPending) setImportPending((s) => new Set(s).add(set.id))
            return
          }
          setSubscribed((s) => new Set(s).add(set.id))
          const toastData: SubscribeToastData = {
            setTitle: set.title,
            importedCount: res.importedCount,
            alreadyOwnedCount: res.alreadyOwnedCount,
            totalWords: res.totalWords,
          }
          rememberSubscribeToast(toastData)
          setToast(toastData)
        }
      } catch {
        // T-0450 — 요청 자체가 던지면(네트워크 끊김 · 서버 액션 실패) 조용히 되돌아가지 않는다.
        //   응답만 잃고 서버는 이미 반영했을 수 있다 — 「못 했다」 고 단정하지 않고 「결과를 확인하지 못했다」 고만 말한다.
        //   구독 상태 · 토스트는 바꾸지 않고(추측하지 않는다), 자동 재시도도 없다.
        setErrors((m) => ({
          ...m,
          [set.id]: wasSubscribed
            ? '제외 요청의 결과를 확인하지 못했어요 — 새로고침하면 실제 상태를 볼 수 있어요'
            : '추가 요청의 결과를 확인하지 못했어요 — 새로고침하면 실제 상태를 볼 수 있어요',
        }))
      } finally {
        setPendingId(null)
      }
    })
  }

  /**
   * 로그인 복귀 후 `?add=<setId>` 를 **한 번만** 이어서 실행한다.
   * 파라미터는 실행 여부와 무관하게 즉시 지워 새로고침이 다시 걸지 않게 한다.
   * 판정 규칙(uuid·게시 세트·이미 구독)은 `lib/library/vocab/add-intent.ts`.
   */
  const router = useRouter()
  const addIntentHandled = useRef(false)
  useEffect(() => {
    if (addIntentHandled.current) return
    addIntentHandled.current = true
    const decision = decideAddIntent({
      raw: searchParams?.get(ADD_INTENT_PARAM),
      isLoggedIn,
      sets,
      subscribedIds: subscribed,
    })
    if (decision.kind === 'none') return
    // history.replaceState 만 쓰면 구독 뒤 revalidatePath 새로고침이 Next 내부 URL(?add= 포함)을 되살린다 —
    // 라우터로 지워 내부 상태까지 맞춘다(2026-11-13 실브라우저에서 재현된 경합).
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href)
      url.searchParams.delete(ADD_INTENT_PARAM)
      router.replace(url.pathname + url.search + url.hash, { scroll: false })
    }
    if (decision.kind === 'subscribe') handleToggle(decision.set)
    // 진입 1회만 — 이후 상태 변화로 다시 실행하지 않는다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    const list = sets.filter((s) => {
      if (category !== 'all' && s.category !== category) return false
      if (mineOnly && !subscribed.has(s.id)) return false
      if (q) {
        const hay = `${s.title} ${s.description ?? ''}`.toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })

    const sorted = [...list]
    switch (sort) {
      case 'most_words':
        sorted.sort((a, b) => b.wordCount - a.wordCount)
        break
      case 'fewest_words':
        sorted.sort((a, b) => a.wordCount - b.wordCount)
        break
      case 'newest':
        sorted.sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        break
      default:
        // 추천순 — 중요도(카테고리: 수능·내신→교육과정→공인→테마) → 사용빈도(구독수) → 큐레이션 순서 → 단어수.
        sorted.sort(
          (a, b) =>
            categoryImportance(b.category) - categoryImportance(a.category) ||
            b.subscriberCount - a.subscriberCount ||
            a.sortOrder - b.sortOrder ||
            b.wordCount - a.wordCount
        )
        break
    }
    return sorted
  }, [sets, category, query, sort, mineOnly, subscribed])

  const isEmptyAll = sets.length === 0
  const isEmptyFiltered = !isEmptyAll && filtered.length === 0
  const mineCount = sets.filter((s) => subscribed.has(s.id)).length

  // 카테고리별 세트 개수 (Information scent · CategoryMatrix 표시용)
  const categoryCounts = useMemo(() => {
    const map: Record<string, number> = {}
    for (const s of sets) {
      map[s.category] = (map[s.category] ?? 0) + 1
    }
    return map
  }, [sets])

  // '전체' + 검색·필터 미사용 시에만 카테고리별 섹션 그룹핑 (chunking — Miller 7±2).
  // 검색/구독필터/특정 카테고리 선택 시에는 평탄 그리드 (사용자 의도 명확).
  /** 기본(묶음) 진입에서 보여 줄 세트별 오류 — 선반(Carousel)은 오류 줄을 그리지 않으므로 여기서 모은다 */
  const carouselErrors = useMemo(
    () =>
      sets
        .filter((s) => errors[s.id])
        .map((s) => ({ id: s.id, title: s.title, message: errors[s.id] as string })),
    [sets, errors],
  )
  const isGrouped = category === 'all' && query.trim() === '' && !mineOnly && sort === 'recommended'

  // 개인 맞춤 추천 — recommend_word_sets_for_user RPC 결과를 라이브러리 세트에 매핑(티어·사유 유지).
  const diagnosed = userDiagnosed ?? userVLevel >= 1
  const recFeatured = useMemo(() => {
    if (recommended.length === 0) return []
    const byId = new Map(sets.map((s) => [s.id, s]))
    return recommended
      .map((r) => {
        const set = byId.get(r.set_id)
        return set ? { set, type: r.recommendation_type, reason: r.reason } : null
      })
      .filter((x): x is { set: PublishedVocabSet; type: string; reason: string } => x != null)
      .slice(0, 8)
  }, [sets, recommended])

  /*
    검색·정렬 줄. **자리를 상황에 따라 옮긴다** — 아래 `controlsFirst` 참조.
  */
  const controls = (
    <>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search
            size={16}
            aria-hidden
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--t2)]"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="단어장 이름·설명 검색"
            aria-label="공용 단어장 검색"
            className="focus:ring-[color-mix(in_srgb,var(--t1)_10%,transparent)] h-11 w-full rounded-[var(--r-md)] border border-[var(--bd)] bg-[var(--bg)] pl-9 pr-3 font-body text-[14px] text-[var(--t1)] transition-colors placeholder:text-[var(--t2)] focus:border-[var(--t1)] focus:outline-none focus:ring-2"
          />
        </div>

        <div className="flex items-center gap-2">
          <label className="sr-only" htmlFor="vocab-sort">
            정렬
          </label>
          <select
            id="vocab-sort"
            value={sort}
            onChange={(e) => setSort(e.target.value as SortKey)}
            className="focus:ring-[color-mix(in_srgb,var(--t1)_10%,transparent)] h-11 rounded-[var(--r-md)] border border-[var(--bd)] bg-[var(--bg)] px-3 font-display text-[13px] font-[600] text-[var(--t2)] focus:border-[var(--t1)] focus:outline-none focus:ring-2"
          >
            <option value="recommended">추천순</option>
            <option value="most_words">단어 많은 순</option>
            <option value="fewest_words">단어 적은 순</option>
            <option value="newest">최신 등록순</option>
          </select>

          {isLoggedIn && (
            <button
              type="button"
              onClick={() => setMineOnly(!mineOnly)}
              aria-pressed={mineOnly}
              className={`focus-visible:ring-[color-mix(in_srgb,var(--t1)_20%,transparent)] inline-flex h-11 items-center gap-2 rounded-[var(--r-md)] border px-3 font-display text-[13px] font-[600] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-1 ${
                mineOnly
                  ? 'border-[var(--t1)] bg-[var(--t1)] text-[var(--bg)]'
                  : 'border-[var(--bd)] bg-[var(--bg)] text-[var(--t2)] hover:bg-[var(--bg2)]'
              }`}
            >
              내 단어장만
              <span
                className={`inline-flex min-w-[18px] justify-center rounded-[var(--r-full)] px-1 text-[11px] tabular-nums ${
                  mineOnly ? 'bg-white/20 text-white' : 'bg-[var(--bg3)] text-[var(--t2)]'
                }`}
              >
                {mineCount}
              </span>
            </button>
          )}
        </div>
      </div>
    </>
  )

  /*
    ⚠️ **둘러볼 때는 책이 먼저, 검색할 때는 검색창이 먼저.**

    실측 2026-09-07(1280×900): 검색 줄과 진단 배너가 위에 있어 첫 표지가 `top 736` 이었고,
    표지의 **제목이 y=959** 로 접힘(900) 아래였다 — 첫 화면에 제목이 읽히는 책이 한 권도 없었다.
    서가의 첫인상은 필터가 아니라 책이다.

    검색어를 넣었거나 카테고리를 고른 뒤에는 반대다: 그때 화면의 주인공은 조건이므로
    조건 줄이 위에 있어야 방금 무엇을 눌렀는지 보인다.

    (모바일 크롬 축소는 이미 `VocabSeriesHeader` 가 한다 — 그쪽은 **면적**을 줄이는 일이고
     여기는 **순서**를 바꾸는 일이라 서로 다른 축이다.)
  */
  const controlsFirst = !isGrouped

  return (
    <div className="flex flex-col gap-5">
      {gate && (
        <AccountGateNotice
          action="subscribe_word_set"
          returnTo={gate.returnTo}
          onDismiss={() => {
            const trigger = gate.trigger
            setGate(null)
            requestAnimationFrame(() => trigger?.focus())
          }}
        />
      )}
      {controlsFirst && controls}
      {/* 카테고리 선택 시에만 빠른 클리어를 위해 CategoryMatrix 유지 (필터 active 표시). 기본 matrix view 일 때는 hide. */}
      {category !== 'all' && (
        <CategoryMatrix
          active={category}
          onChange={setCategory}
          counts={categoryCounts}
          totalCount={sets.length}
        />
      )}

      {isEmptyAll ? (
        <ShelfEmptyState
          title="아직 공개된 단어장이 없어요"
          body="큐레이션된 컬렉션이 준비되는 대로 여기에 올라와요. 그동안 원서 한 권을 담으면 챕터별 단어장이 함께 생기니, 거기서부터 시작해도 좋아요."
          ctaHref="/library/books"
          ctaLabel="도서 보러 가기"
        />
      ) : isEmptyFiltered ? (
        // ⚠️ 필터가 0건을 만든 경우다. 여기에 되돌릴 버튼이 없으면 카테고리 칩을 잘못 누른
        //    사람이 빠져나오지 못한다 — 이웃 화면(BooksExplorer·ComicsBrowser)은 이미
        //    「필터 초기화」를 주는데 여기만 없었다(2026-09-05).
        <ShelfEmptyState
          tone="filtered"
          title="조건에 맞는 단어장이 없어요"
          body={
            mineOnly
              ? '「내 단어장만」이 켜져 있어요. 아직 담은 세트가 없다면 조건을 풀고 전체에서 골라 보세요.'
              : '검색어나 카테고리가 서로를 좁히고 있어요. 조건을 되돌리면 전체 목록이 다시 보여요.'
          }
          onAction={resetFilters}
          actionLabel="필터 초기화"
          ctaHref="/library/books"
          ctaLabel="도서 보러 가기"
        />
      ) : isGrouped ? (
        <div className="flex flex-col gap-6">
          {/* 개인 맞춤 추천 — 진단 엔진(recommend_word_sets_for_user) 결과·티어·사유. 미진단/추천없음이면 진단 유도 */}
          {recFeatured.length >= 1 ? (
            <FeaturedRow
              title={`내 수준 추천 · V${userVLevel} 맞춤`}
              subtitle="진단 기반 — 왜 추천인지 함께 표시"
              items={recFeatured}
              subscribed={subscribed}
              pendingId={pendingId}
              errors={errors}
              onToggle={handleToggle}
              onPreview={setPreviewing}
            />
          ) : recommendedFailed ? (
            // 추천 조회 실패 — 「추천 없음」 · 「진단 받기」 로 접지 않는다(진단 여부도 이 응답으로는 모른다). 자동 재조회 없음
            <p role="status" data-testid="vocab-recommend-unavailable" className="break-keep px-1 font-body text-[13px] text-[var(--t2)]">
              내 수준 추천을 지금 불러오지 못했어요. 추천할 단어장이 없다는 뜻은 아니에요.
            </p>
          ) : !diagnosed ? (
            <DiagnosePrompt />
          ) : null}
          {/* v06.33 — OTT/Netflix 스타일 카테고리별 가로 carousel */}
          <VocabSetCarousel
            sets={filtered}
            subscribedIds={subscribed}
            pendingId={pendingId}
            isLoggedIn={isLoggedIn}
            onPreview={setPreviewing}
            onToggle={handleToggle}
            onSelectCategory={(id) => setCategory(id)}
          />
          {/* T-0450 F02 — 기본(묶음) 진입은 카드가 아니라 선반이라 카드별 오류 줄이 없다. 이 자리에서 세트별로 말한다. */}
          {carouselErrors.length > 0 && (
            <div role="alert" data-testid="vocab-toggle-errors" className="flex flex-col gap-1 px-1">
              {carouselErrors.map(({ id, title, message }) => (
                <p key={id} className="break-keep font-body text-[12px] text-[var(--error-ink)]">
                  <span className="font-[700]">{title}</span> — {message}
                </p>
              ))}
            </div>
          )}
          <ImportRetryList sets={sets} pending={importPending} busyId={pendingId} onRetry={handleToggle} />
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {/* Dense matrix grid — Are.na / Linear board 영감 */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
            {filtered.map((set) => (
              <VocabSetCard
                key={set.id}
                set={set}
                isSubscribed={subscribed.has(set.id)}
                isPending={pendingId === set.id}
                errorMessage={errors[set.id] ?? null}
                onToggle={handleToggle}
                onPreview={setPreviewing}
              />
            ))}
          </div>
          <ImportRetryList sets={sets} pending={importPending} busyId={pendingId} onRetry={handleToggle} />
        </div>
      )}

      {/* 둘러보기 화면에서는 책을 먼저 보인 뒤 조건 줄을 준다. */}
      {!controlsFirst && controls}

      <VocabSetPreviewModal
        set={previewing}
        isSubscribed={previewing ? subscribed.has(previewing.id) : false}
        isPending={previewing ? pendingId === previewing.id : false}
        onToggle={(s) => handleToggle(s)}
        onClose={() => setPreviewing(null)}
      />

      <SubscribeSuccessToast
        data={toast}
        onClose={() => {
          clearSubscribeToast()
          setToast(null)
        }}
      />
    </div>
  )
}

// 미진단 학습자 — 개인 맞춤 추천 대신 진단 유도 배너.
// v07 — 원색 보라 점선 상자 → 주묵 왼쪽 획 + 주묵 CTA. 진단은 이 화면의 1차 행동이다.
function DiagnosePrompt() {
  return (
    <a
      href="/diagnostic"
      className="flex items-center justify-between gap-3 rounded-[var(--r-md)] border border-[var(--bd)] border-l-[3px] border-l-[var(--ju)] bg-[var(--bg)] px-4 py-3 no-underline transition-colors duration-[var(--dur-normal)] ease-[var(--ease)] hover:bg-[var(--ju-wash)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ju)]"
    >
      <span className="flex items-center gap-3">
        <span
          aria-hidden
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center text-[var(--ju)]"
        >
          <Gwonjeom size={15} />
        </span>
        <span className="flex flex-col">
          <span className="font-display text-[13.5px] font-[800] text-[var(--t1)]">
            내 수준 맞춤 추천 받기
          </span>
          <span className="font-body text-[12px] text-[var(--t2)]">
            1분 진단하면 지금 딱 맞는 단어장을 추천해드려요
          </span>
        </span>
      </span>
      <span className="inline-flex min-h-[44px] shrink-0 items-center whitespace-nowrap rounded-[var(--r-sm)] bg-[var(--ju)] px-3 font-display text-[12px] font-[700] text-[var(--on-ju)]">
        진단하기
      </span>
    </a>
  )
}

// 상단 추천 — 진단 엔진 결과(티어·사유)를 라이브러리 네이티브 카드로 가로 스크롤 노출.
function FeaturedRow({
  title,
  subtitle,
  items,
  subscribed,
  pendingId,
  errors,
  onToggle,
  onPreview,
}: {
  title: string
  subtitle: string
  items: { set: PublishedVocabSet; type: string; reason: string }[]
  subscribed: Set<string>
  pendingId: string | null
  errors: Record<string, string | null>
  onToggle: (set: PublishedVocabSet) => void
  onPreview: (set: PublishedVocabSet) => void
}) {
  return (
    <section aria-label="맞춤 추천 단어장" className="flex flex-col gap-3">
      <div className="flex items-center gap-2 px-1">
        <span
          aria-hidden
          className="bg-ios-purple/12 inline-flex h-6 w-6 items-center justify-center rounded-ios-sm text-ios-purple"
        >
          <Gwonjeom size={14} />
        </span>
        <h2 className="font-display text-[15px] font-[800] text-[var(--t1)]">{title}</h2>
        <span className="font-body text-[12px] text-[var(--t2)]">{subtitle}</span>
      </div>
      <div className="-mx-1 flex snap-x gap-3 overflow-x-auto px-1 pb-2 [scrollbar-width:thin]">
        {items.map(({ set, type, reason }) => {
          const badge = TIER_BADGE[type] ?? TIER_BADGE.fallback!
          return (
            <div
              key={set.id}
              className="flex w-[128px] shrink-0 snap-start flex-col gap-2 sm:w-[144px]"
            >
              <VocabSetCard
                set={set}
                isSubscribed={subscribed.has(set.id)}
                isPending={pendingId === set.id}
                errorMessage={errors[set.id] ?? null}
                onToggle={onToggle}
                onPreview={onPreview}
                hideKind
              />
              {/*
                왜 추천? — 티어 배지 + 사유.

                **한 줄로 고정한다.** `line-clamp-2` 였을 때 사유가 문장 중간에서 잘렸고
                ("남들이 비워 둔 자리를 메…"), 카드마다 1~2줄로 갈려 배지 아래 블록 높이가
                제각각이었다(실측 2026-08-16). 사유는 추천의 **근거**라 반쯤 잘리면 설득이
                안 되느니만 못하다 — 그럴 바엔 한 줄만 단정하게 보이고, 전문은 카드를 열어
                보게 한다. 높이를 예약해(`min-h`) 사유가 짧은 카드도 줄이 안 밀리게 한다.
                전체 문장은 `title` 로 남겨 마우스·스크린리더가 닿게 둔다.
              */}
              <div className="flex flex-col gap-1 px-1">
                <span
                  className="inline-flex w-fit items-center rounded-[var(--r-full)] px-2 py-1 font-display text-[9px] font-[800] uppercase tracking-wider"
                  style={{ backgroundColor: badge.bg, color: badge.text }}
                >
                  {badge.label}
                </span>
                <span
                  title={reason}
                  className="line-clamp-1 min-h-[14px] font-body text-[10.5px] leading-snug text-[var(--t2)]"
                >
                  {reason}
                </span>
              </div>
            </div>
          )
        })}
      </div>
    </section>
  )
}

/**
 * 부분 성공(구독은 됐는데 단어를 담지 못함) 세트의 「다시 담기」. 같은 토글 핸들러를 부른다 — 지역 구독 상태가 올라가지 않았으므로
 * subscribeSet 이 다시 실행되고, 구독 upsert 는 멱등이라 단어 담기만 다시 한다. 자동 재시도는 없다(학습자가 누를 때만).
 */
function ImportRetryList({
  sets,
  pending,
  busyId,
  onRetry,
}: {
  sets: PublishedVocabSet[]
  pending: Set<string>
  busyId: string | null
  onRetry: (set: PublishedVocabSet) => void
}) {
  const items = sets.filter((s) => pending.has(s.id))
  if (items.length === 0) return null
  return (
    <ul data-testid="vocab-import-retry" className="flex flex-col gap-2 px-1">
      {items.map((set) => (
        <li key={set.id} className="flex flex-wrap items-center gap-3">
          <span className="break-keep font-body text-[12px] text-[var(--t2)]">
            <span className="font-[700] text-[var(--t1)]">{set.title}</span> — 단어 담기를 마치지 못했어요
          </span>
          <button
            type="button"
            onClick={() => onRetry(set)}
            disabled={busyId === set.id}
            className="inline-flex min-h-[44px] items-center rounded-[var(--r-md)] border border-[var(--bd)] bg-[var(--bg)] px-4 font-display text-[12.5px] font-[700] text-[var(--t1)] transition-colors hover:border-[var(--p)] hover:text-[var(--p)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)] disabled:cursor-wait disabled:opacity-60"
          >
            {busyId === set.id ? '담는 중…' : '다시 담기'}
          </button>
        </li>
      ))}
    </ul>
  )
}
