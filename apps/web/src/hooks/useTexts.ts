// apps/web/src/hooks/useTexts.ts
//
// TextViewer 허브 (/text) 데이터 훅 — Phase 3 Supabase 연동.
//
// useHubData 패턴 정합:
//   - useAuthUserId 로 인증 결정 후 SWR 키 발행
//   - dedupingInterval 5초 / revalidateOnFocus / revalidateOnReconnect
//   - RLS 자동 격리 (auth.uid() = user_id)

'use client'

import { useEffect, useRef, useState } from 'react'
import useSWR from 'swr'

import { createClient } from '@/lib/supabase/client'
import { readingLifecycleFromStatus, readingLifecycleOf } from '@/lib/library/reading-lifecycle'
import { dedupeByMarker } from '@/lib/articles/canonical-text'
import type { CEFRLevel, LibraryText } from '@/types/library'

import type { Tables } from '@vocaflow/types'

type TextsRow = Tables<'texts'>

const CATEGORY_MAP: Record<string, string> = {
  library: '라이브러리',
  'direct-script': '직접 입력',
  'direct-file': '파일',
  'shared-set': '공용 단어장',
}

/**
 * `texts.source_url` 의 ACP 마커에서 기사 id 를 뽑는다.
 * `lib/articles/start-learning.ts` 가 `article:{uuid}` 로 심는다(중복 학습 방지용 키).
 * 이 마커가 **기사 표지를 그릴 수 있는 유일한 단서**다 — `texts` 자체에는 출처 컬럼이 없다.
 */
export function articleIdFromMarker(sourceUrl: string | null | undefined): string | null {
  const m = /^article:([0-9a-f-]{36})$/i.exec((sourceUrl ?? '').trim())
  return m ? m[1] : null
}

/** 기사 id → 표지에 필요한 최소 메타. `fetchTexts` 가 한 번에 채운다. */
type ArticleCoverMeta = {
  source: string | null
  register: string | null
  hasAudio: boolean
  /** HEAD 검증을 통과한 URL 만 담는다 — 검증 전 URL 은 null 로 둔다. */
  coverUrl: string | null
  readingMinutes: number | null
}

function mapDbToLibraryText(row: TextsRow, articleMeta?: Map<string, ArticleCoverMeta>): LibraryText {
  const art = articleMeta?.get(articleIdFromMarker(row.source_url) ?? '')
  const content = row.content ?? ''
  const wordCount = content.split(/\s+/).filter(Boolean).length
  const totalPages = Math.max(1, Math.ceil(wordCount / 250))
  const progress = Number(row.progress_percent ?? 0)
  const currentPage = Math.floor((totalPages * progress) / 100)

  return {
    id: row.id,
    title: row.title,
    author: row.author || '저자 미상',
    cefrLevel: (row.cefr_level || 'B1') as CEFRLevel,
    category: CATEGORY_MAP[row.source ?? 'direct-script'] ?? '직접 입력',
    preview:
      content.slice(0, 100).trim() + (content.length > 100 ? '…' : ''),
    wordCount,
    progressPercent: progress,
    readingLifecycle: readingLifecycleFromStatus(row.status, progress),
    totalPages,
    currentPage,
    coverGradient: {
      from: row.cover_from || '#A78BFA',
      to: row.cover_to || '#6D28D9',
    },
    addedAt: new Date(row.created_at || Date.now()),
    lastStudiedAt: row.last_opened ? new Date(row.last_opened) : null,
    isBookmarked: row.is_bookmarked ?? false,
    bookId: null,
    articleSource: art?.source ?? null,
    articleRegister: art?.register ?? null,
    articleHasAudio: art?.hasAudio ?? false,
    articleCoverUrl: art?.coverUrl ?? null,
    articleReadingMinutes: art?.readingMinutes ?? null,
  }
}

/**
 * library_book_id 가 있는 chapter rows 를 도서 단위로 집계 → 1 LibraryText.
 *   - title/author/cefr_band/book_v_level/chapter_count = library_books 메타 우선
 *   - progressPercent = round(completed_chapters / chapter_count × 100)
 *   - preview = "총 N장 · 진행 M장 · 완료 K장"
 *   - lastStudiedAt = max(last_opened)
 *   - id = library_book_id (카드 클릭 → /my/books/[bookId])
 */
interface LibraryBookMeta {
  id: string
  title: string | null
  author: string | null
  cefr_level: string | null
  cefr_band: string | null
  book_v_level: number | null
  chapter_count: number | null
  cover_from: string | null
  cover_to: string | null
  lexical_coverage: Record<string, number> | null
  cover_image_url: string | null
  is_picture_book: boolean | null
}

type JoinedRow = TextsRow & { library_books: LibraryBookMeta | null }

/**
 * v06.32 — getResumeTarget 로직 client-side 동일 적용 (서버 redirect 우회).
 * 우선순위: 읽던 장(in_progress · extracted — reading-lifecycle 정본) > not_started > 첫 chapter.
 *   단어 추출(extracted)은 독서 완료가 아니다 — lib/library/resume-queries · complete-chapter 와 같은 장으로 재개한다.
 */
function groupReadingLifecycle(rows: JoinedRow[], total: number) {
  const states = rows.map(r => readingLifecycleFromStatus(r.status, Number(r.progress_percent ?? 0)))
  if (rows.length > 0 && rows.length === total && states.every(s => s === 'completed')) return 'completed' as const
  return states.some(s => s !== 'not_started') ? 'in_progress' as const : 'not_started' as const
}
function pickResumeTextId(sortedChapters: JoinedRow[]): string | null {
  const lifecycleOf = (r: JoinedRow) => readingLifecycleFromStatus(r.status, Number(r.progress_percent ?? 0))
  const inProg = sortedChapters.find((r) => lifecycleOf(r) === 'in_progress')
  if (inProg) return inProg.id
  const notStarted = sortedChapters.find((r) => lifecycleOf(r) === 'not_started')
  if (notStarted) return notStarted.id
  return sortedChapters[0]?.id ?? null
}

/**
 * v06.34 — 사용자 직접 입력 책 그룹(user_book_group_id) 의 챕터들을 1 LibraryText 로 집계.
 * library_books 메타가 없는 점만 다르고 나머지는 aggregateBookChapters 와 동일 구조.
 */
function aggregateUserBookChapters(
  groupId: string,
  rows: JoinedRow[],
): LibraryText {
  const sorted = [...rows].sort(
    (a, b) => (a.chapter_idx ?? 0) - (b.chapter_idx ?? 0),
  )
  const first = sorted[0]!

  const title = first.title || '제목 없음'
  const author = first.author || '저자 미상'
  const cefrLevel = (first.cefr_level || 'B1') as CEFRLevel

  const totalChapters = sorted.length
  const progressCompleted = sorted.filter(
    (r) => Number(r.progress_percent ?? 0) >= 100,
  ).length
  const completed = progressCompleted
  const inProgress = sorted.filter((r) => {
    return readingLifecycleFromStatus(r.status, Number(r.progress_percent ?? 0)) === 'in_progress'
  }).length

  const progressPercent =
    totalChapters > 0 ? Math.round((progressCompleted / totalChapters) * 100) : 0

  const wordCount = sorted.reduce((acc, r) => {
    const c = r.content ?? ''
    return acc + c.split(/\s+/).filter(Boolean).length
  }, 0)

  let lastStudiedAt: Date | null = null
  for (const r of sorted) {
    const t = r.last_opened ? new Date(r.last_opened) : null
    if (t && (!lastStudiedAt || t > lastStudiedAt)) lastStudiedAt = t
  }

  const previewParts: string[] = [`총 ${totalChapters}장`]
  if (inProgress > 0) previewParts.push(`진행 ${inProgress}장`)
  if (completed > 0) previewParts.push(`완료 ${completed}장`)

  return {
    id: groupId,
    title,
    author,
    cefrLevel,
    category: '내 책',
    preview: previewParts.join(' · '),
    wordCount,
    progressPercent,
    readingLifecycle: groupReadingLifecycle(sorted, totalChapters),
    totalPages: totalChapters,
    currentPage: completed,
    coverGradient: {
      from: first.cover_from ?? '#A78BFA',
      to: first.cover_to ?? '#6D28D9',
    },
    addedAt: new Date(first.created_at || Date.now()),
    lastStudiedAt,
    isBookmarked: sorted.some((r) => r.is_bookmarked === true),
    bookId: null,
    userBookGroupId: groupId,
    nextTextId: pickResumeTextId(sorted),
    chapterCount: totalChapters,
    completedChapters: completed,
  }
}

function aggregateBookChapters(
  bookId: string,
  rows: JoinedRow[],
): LibraryText {
  const sorted = [...rows].sort(
    (a, b) => (a.chapter_idx ?? 0) - (b.chapter_idx ?? 0),
  )
  const first = sorted[0]!
  const meta = first.library_books

  const title = meta?.title ?? first.title ?? '제목 없음'
  const author = meta?.author ?? first.author ?? '저자 미상'
  const cefrLevel = (meta?.cefr_band ??
    meta?.cefr_level ??
    first.cefr_level ??
    'B1') as CEFRLevel

  const totalChapters = meta?.chapter_count ?? sorted.length
  const progressCompleted = sorted.filter(
    (r) => Number(r.progress_percent ?? 0) >= 100,
  ).length
  const completed = progressCompleted
  const inProgress = sorted.filter((r) => {
    return readingLifecycleFromStatus(r.status, Number(r.progress_percent ?? 0)) === 'in_progress'
  }).length

  const progressPercent =
    totalChapters > 0 ? Math.round((progressCompleted / totalChapters) * 100) : 0

  const wordCount = sorted.reduce((acc, r) => {
    const c = r.content ?? ''
    return acc + c.split(/\s+/).filter(Boolean).length
  }, 0)

  let lastStudiedAt: Date | null = null
  for (const r of sorted) {
    const t = r.last_opened ? new Date(r.last_opened) : null
    if (t && (!lastStudiedAt || t > lastStudiedAt)) lastStudiedAt = t
  }

  const previewParts: string[] = [`총 ${totalChapters}장`]
  if (inProgress > 0) previewParts.push(`진행 ${inProgress}장`)
  if (completed > 0) previewParts.push(`완료 ${completed}장`)

  return {
    id: bookId,
    title,
    author,
    cefrLevel,
    category: '라이브러리',
    preview: previewParts.join(' · '),
    wordCount,
    progressPercent,
    readingLifecycle: groupReadingLifecycle(sorted, totalChapters),
    totalPages: totalChapters,
    currentPage: completed,
    coverGradient: {
      from: meta?.cover_from ?? first.cover_from ?? '#A78BFA',
      to: meta?.cover_to ?? first.cover_to ?? '#6D28D9',
    },
    addedAt: new Date(first.created_at || Date.now()),
    lastStudiedAt,
    isBookmarked: sorted.some((r) => r.is_bookmarked === true),
    bookId,
    nextTextId: pickResumeTextId(sorted),
    chapterCount: totalChapters,
    completedChapters: completed,
    bookVLevel: meta?.book_v_level ?? null,
    lexicalCoverage: meta?.lexical_coverage ?? null,
    coverImageUrl: meta?.cover_image_url ?? null,
    isPictureBook: meta?.is_picture_book ?? false,
  }
}

function useAuthUserId() {
  const currentIdentity = useRef<string | null>(null)
  const [userId, setUserId] = useState<string | null>(null)
  const [authReady, setAuthReady] = useState(false)
  const [authError, setAuthError] = useState<Error | null>(null)

  useEffect(() => {
    const supabase = createClient()
    let mounted = true
    let generation = 0
    let confirmed: string | null = null
    let expected: string | undefined
    let verifying = false
    let timer: ReturnType<typeof setTimeout> | undefined
    const clearTimer = () => { if (timer !== undefined) clearTimeout(timer); timer = undefined }
    const verify = (mine: number, wanted?: string) => {
      void supabase.auth.getUser().then(({ data, error }) => {
        if (!mounted || mine !== generation) return
        const id = data.user?.id ?? null
        verifying = false
        if (error || (wanted !== undefined && id !== wanted)) {
          confirmed = null
          currentIdentity.current = null
          setUserId(null)
          setAuthError(new Error('계정을 확인하지 못했습니다'))
        } else {
          confirmed = id
          currentIdentity.current = id
          setUserId(id)
          setAuthError(null)
        }
        setAuthReady(true)
      }).catch(() => {
        if (!mounted || mine !== generation) return
        verifying = false
        confirmed = null
        currentIdentity.current = null
        setUserId(null)
        setAuthError(new Error('계정을 확인하지 못했습니다'))
        setAuthReady(true)
      })
    }
    const begin = (wanted?: string, deferred = false) => {
      const mine = ++generation
      clearTimer()
      expected = wanted
      verifying = true
      confirmed = null
      currentIdentity.current = null
      setUserId(null)
      setAuthError(null)
      setAuthReady(false)
      if (deferred) timer = setTimeout(() => { timer = undefined; verify(mine, wanted) }, 0)
      else verify(mine, wanted)
    }
    begin()
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (!mounted) return
      if (event === 'SIGNED_OUT') {
        ++generation
        clearTimer()
        verifying = false
        expected = undefined
        confirmed = null
        currentIdentity.current = null
        setUserId(null)
        setAuthError(null)
        setAuthReady(true)
        return
      }
      // Null refresh/initial notifications are not an explicit sign-out decision.
      const next = session?.user?.id
      if (!next || next === confirmed || (verifying && expected === next)) return
      // SDK reads must run after this synchronous subscriber releases the Auth lock.
      begin(next, true)
    })
    return () => {
      mounted = false
      currentIdentity.current = null
      ++generation
      clearTimer()
      sub.subscription.unsubscribe()
    }
  }, [])

  return { userId, authReady, authError, currentIdentity }
}

export async function fetchTexts(userId: string): Promise<LibraryText[]> {
  const supabase = createClient()
  const { data, error } = await supabase
    .from('texts')
    .select(
      '*, library_books (id, title, author, cefr_level, cefr_band, book_v_level, chapter_count, cover_from, cover_to, lexical_coverage, cover_image_url, is_picture_book)',
    )
    .eq('user_id', userId)
    .order('last_opened', { ascending: false, nullsFirst: false })

  if (error) {
    throw new Error('내 라이브러리를 불러오지 못했습니다')
  }

  const rows = (data ?? []) as unknown as JoinedRow[]

  // library_book_id (curated) → bookGroups
  // user_book_group_id (사용자 직접 입력 책) → userBookGroups
  // 둘 다 없는 row → standalone (단일 스크립트)
  const bookGroups = new Map<string, JoinedRow[]>()
  const userBookGroups = new Map<string, JoinedRow[]>()
  const standaloneAll: JoinedRow[] = []
  for (const r of rows) {
    const bid = r.library_book_id
    const ugid = (r as JoinedRow & { user_book_group_id: string | null })
      .user_book_group_id
    if (bid) {
      const arr = bookGroups.get(bid) ?? []
      arr.push(r)
      bookGroups.set(bid, arr)
    } else if (ugid) {
      const arr = userBookGroups.get(ugid) ?? []
      arr.push(r)
      userBookGroups.set(ugid, arr)
    } else {
      standaloneAll.push(r)
    }
  }
  // 같은 기사 마커 행이 둘 이상(시작 경합이 남긴 중복)이면 서버 조회와 같은 정본(가장 오래된 행) 하나만 보인다 — 행은 지우지 않는다.
  const standalone = dedupeByMarker(standaloneAll, (r) => {
    // 서버 조회와 같은 키(정확한 source_url 문자열)로 묶는다.
    return articleIdFromMarker(r.source_url) ? (r.source_url as string) : null
  })

  const out: LibraryText[] = []
  for (const [bookId, chapters] of bookGroups) {
    out.push(aggregateBookChapters(bookId, chapters))
  }
  for (const [groupId, chapters] of userBookGroups) {
    out.push(aggregateUserBookChapters(groupId, chapters))
  }
  // ACP 기사에서 시작한 글의 표지 메타 — `texts` 에 출처 컬럼이 없어 한 번 더 조회한다.
  //   조회는 마커가 있을 때만 일어난다(기사를 하나도 안 담은 사용자는 추가 왕복 0).
  const articleIds = standalone
    .map((r) => articleIdFromMarker(r.source_url))
    .filter((v): v is string => !!v)
  const articleMeta = new Map<string, ArticleCoverMeta>()
  if (articleIds.length) {
    const { data: arts } = await supabase
      .from('library_articles')
      .select('id, source, register, audio_url, reading_minutes, cover_image_url, cover_verified_at')
      .in('id', [...new Set(articleIds)])
    for (const a of (arts ?? []) as Array<{
      id: string
      source: string | null
      register: string | null
      audio_url: string | null
      reading_minutes: number | null
      cover_image_url: string | null
      cover_verified_at: string | null
    }>) {
      articleMeta.set(a.id, {
        source: a.source,
        register: a.register,
        hasAudio: !!a.audio_url?.trim(),
        // ⚠️ **검증 통과분만** 넘긴다. URL 이 있어도 `cover_verified_at` 이 비어 있으면
        //   죽은 링크일 수 있고, 그러면 디자인 표지보다 나쁜 **검은 박스**가 된다
        //   (2026-08-15 실측: Standard Ebooks 시드 1,450건 중 1,369건이 404 였다).
        coverUrl: a.cover_verified_at ? a.cover_image_url : null,
        readingMinutes: a.reading_minutes,
      })
    }
  }

  for (const r of standalone) {
    out.push(mapDbToLibraryText(r, articleMeta))
  }
  // lastStudiedAt DESC, null 마지막
  out.sort((a, b) => {
    const at = a.lastStudiedAt?.getTime() ?? 0
    const bt = b.lastStudiedAt?.getTime() ?? 0
    return bt - at
  })
  return out
}

export interface UseTextsResult {
  texts: LibraryText[]
  isLoading: boolean
  error: Error | null
  stats: {
    total: number
    conquered: number
    inProgress: number
    notStarted: number
  }
  continueText: LibraryText | null
  refresh: () => void
}

export function useTexts(): UseTextsResult {
  const { userId, authReady, authError, currentIdentity } = useAuthUserId()

  const swr = useSWR(
    authReady && !authError && userId ? ['texts', userId] as const : null,
    ([, id]) => currentIdentity.current === id ? fetchTexts(id) : Promise.resolve([]),
    {
      keepPreviousData: false,
      dedupingInterval: 5_000,
      revalidateOnFocus: true,
      revalidateOnReconnect: true,
    },
  )

  const texts = authReady && !authError && userId ? swr.data ?? [] : []

  const stats = {
    total: texts.length,
    conquered: texts.filter((t) => readingLifecycleOf(t) === 'completed').length,
    inProgress: texts.filter(
      (t) => readingLifecycleOf(t) === 'in_progress',
    ).length,
    notStarted: texts.filter((t) => readingLifecycleOf(t) === 'not_started').length,
  }

  const continueText =
    texts
      .filter((t) => readingLifecycleOf(t) === 'in_progress')
      .sort((a, b) => {
        const aTime = a.lastStudiedAt?.getTime() ?? 0
        const bTime = b.lastStudiedAt?.getTime() ?? 0
        return bTime - aTime
      })[0] ?? null

  return {
    texts,
    isLoading: !authReady || (!!userId && swr.isLoading),
    error: authError ?? (authReady && userId ? (swr.error as Error | undefined) ?? null : null),
    stats,
    continueText,
    refresh: () => {
      if (authReady && !authError && userId && currentIdentity.current === userId) void swr.mutate()
    },
  }
}
