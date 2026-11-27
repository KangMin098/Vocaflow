// apps/web/src/components/workspace/UnifiedHeader.tsx
// v06.42 — 컴팩트 2-행 sticky header (breadcrumb 제거로 중복 해소).
//
//   Row A — 표지 + 제목 + 인라인 메타(CEFR·작가·Ch.N/total·✓N·단어장칩) + 액션(북마크·타이포·집중 + chapter nav + 완료)
//   Row B — ModePills (학습 도구)
//
// 중복/불필요 제거: breadcrumb 행 삭제(책제목·Chapter 중복 → 제목 1회·Ch.N/total 1회),
//   insight 아이콘 + 더보기(...) 버튼 제거(단어장 칩이 insight 트리거), back 은 화살표 1개.

'use client'

import Link from 'next/link'
import { useEffect, useId, useState } from 'react'
import {
  ArrowLeft,
  Bookmark,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Focus,
  Layers,
  List,
  Maximize,
  Minimize,
  SlidersHorizontal,
  Type,
} from 'lucide-react'

import { CEFRBadge } from '@/components/library/CEFRBadge'
import type { LibraryText, CEFRLevel, ModeKey, ModeStatus } from '@/types/library'
import { ModePills } from './ModePills'
import { TypePopover } from './TypePopover'
import { applyReaderTypePrefs, readReaderTypePrefs, ILLUSTRATED_READER_TYPE_DEFAULT } from '@/lib/reader/type-prefs'
import { WorkspaceChapterNav } from './WorkspaceChapterNav'
import {
  CompleteChapterButton,
  type ChapterDisplayStatus,
} from './CompleteChapterButton'
import type {
  BookContextChapter,
  ChapterStatus,
} from './WorkspaceBookContext'
import type {
  BookInfo,
  ChapterNavItem,
} from '@/app/(main)/text/[id]/text-content-context'

interface UnifiedHeaderProps {
  text: LibraryText
  /** library_book chapter일 때만 — 사용자 직접 입력 텍스트는 null */
  book: BookInfo | null
  chapters: ChapterNavItem[]
  currentChapterIdx: number | null
  currentTextId: string
  currentChapterStatus: ChapterDisplayStatus
  /** v06.30 — 챕터 단어장 구독 통계 (library_book only). 클릭 시 InsightPanel 열림 */
  bookWordSetStats: { subscribed: number; total: number } | null
  isBookmarked: boolean
  onToggleBookmark: () => void
  onToggleInsight: () => void
  onToggleFocus: () => void
  isFocusMode: boolean
  fullscreen?: { active: boolean; toggle: () => void }
  /** Phase 11.16.1 — ModePills 통합 (Row 3) */
  currentMode: ModeKey
  illustratedPageNumber?: number
  modeStatus: Record<ModeKey, ModeStatus>
  /** "단어" 모드 클릭 시 이동할 단어장(WordVault) href — 자료별로 page.tsx 에서 계산 */
  wordsHref: string
  /** "카드" 모드 클릭 시 이동할 Flashcard href — 자료 스코프(?set/?text) 포함 */
  flashcardHref: string
  /** ModePills "Quiz" 목적지(이 글·챕터 퀴즈) */
  quizHref?: string
  /** "블리츠" 모드 클릭 시 이동할 WordBlitz href — 자료 스코프(?set/?text) 포함 */
  wordblitzHref: string
  arcadeHref: string
}

export function UnifiedHeader({
  text,
  book,
  chapters,
  currentChapterIdx,
  currentTextId,
  currentChapterStatus,
  bookWordSetStats,
  isBookmarked,
  onToggleBookmark,
  onToggleInsight,
  onToggleFocus,
  isFocusMode,
  fullscreen,
  currentMode,
  illustratedPageNumber,
  modeStatus,
  wordsHref,
  flashcardHref,
  quizHref,
  wordblitzHref,
  arcadeHref,
}: UnifiedHeaderProps) {
  const [isTypeOpen, setIsTypeOpen] = useState(false)
  const typePopoverId = useId()
  const illustratedFocus = Boolean(fullscreen?.active && illustratedPageNumber !== undefined)
  // 지난번 고른 글자 크기 · 줄 간격을 읽기 화면이 열릴 때 적용한다(타이포 팝오버가 저장 — lib/reader/type-prefs)
  useEffect(() => {
    applyReaderTypePrefs(readReaderTypePrefs(illustratedFocus ? ILLUSTRATED_READER_TYPE_DEFAULT : undefined))
  }, [illustratedFocus])
  const [navOpen, setNavOpen] = useState(false)
  const [toolsOpen, setToolsOpen] = useState(false)
  const toolsId = useId()
  useEffect(() => {
    if (!toolsOpen) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      const panel = document.getElementById(toolsId)
      if (panel?.contains(document.activeElement)) {
        document.querySelector<HTMLButtonElement>(`[aria-controls="${toolsId}"]`)?.focus()
      }
      setToolsOpen(false)
    }
    const onDown = (event: PointerEvent) => {
      if (!(event.target as Element).closest('[data-reader-tools]')) setToolsOpen(false)
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('pointerdown', onDown)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('pointerdown', onDown)
    }
  }, [toolsOpen, toolsId])

  const hasChapterContext = book != null && currentChapterIdx != null
  const isUserBookGroup = hasChapterContext && !text.bookId && Boolean(text.userBookGroupId)
  const totalChapters = chapters.length
  const completedCount = chapters.filter(
    (c) => c.status === 'completed' || c.status === 'conquered',
  ).length

  const currentIdx = hasChapterContext
    ? chapters.findIndex((c) => c.chapterIdx === currentChapterIdx)
    : -1
  const prevChapter = currentIdx > 0 ? chapters[currentIdx - 1]! : null
  const nextChapter =
    currentIdx >= 0 && currentIdx < chapters.length - 1 ? chapters[currentIdx + 1]! : null

  const filledDots = Math.floor(text.progressPercent / 10)
  const partialDot = text.progressPercent % 10 >= 5

  if (illustratedPageNumber !== undefined) {
    return (
      <header role="banner" data-reader-focus-header={fullscreen?.active ? '' : undefined} data-reader-book-header className="relative z-30 shrink-0 border-b border-[var(--bd)] bg-[var(--reading-bg)]">
        <div className="mx-auto flex h-12 max-w-[1200px] items-center justify-between gap-2 px-2 sm:px-4">
        {!fullscreen?.active && <Link href={text.bookId ? `/library/books/${text.bookId}?preview=1` : '/text'} aria-label="책으로 돌아가기" className="grid size-11 shrink-0 place-items-center rounded-[var(--r-sm)] text-[var(--t2)] hover:bg-[var(--bg2)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--p)]"><ArrowLeft size={16} aria-hidden /></Link>}
        <h1 className="min-w-0 truncate font-english text-sm font-semibold text-[var(--t1)]">{book?.title ?? text.title}<span className="ml-3 text-xs font-normal text-[var(--t2)]">{currentChapterIdx}장</span></h1>
        <div className="flex shrink-0 items-center gap-1">
          {!fullscreen?.active && <div className="relative" data-reader-tools>
            <button type="button" onClick={() => setToolsOpen(value => !value)} aria-label="학습 도구" title="학습 도구" aria-expanded={toolsOpen} aria-controls={toolsId} className="grid size-11 place-items-center rounded-[var(--r-sm)] text-[var(--t2)] hover:bg-[var(--bg2)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--p)]"><SlidersHorizontal size={16} aria-hidden /></button>
            {toolsOpen && <div id={toolsId} className="absolute right-0 top-full z-40 w-[min(600px,calc(100vw-24px))] rounded-[var(--r-md)] border border-[var(--bd)] bg-[var(--reading-bg)] p-3 shadow-[var(--sh-md)]">
              <ModePills textId={currentTextId} currentMode={currentMode} illustratedPageNumber={illustratedPageNumber} modeStatus={modeStatus} isFocusMode={false} wordsHref={wordsHref} flashcardHref={flashcardHref} quizHref={quizHref} wordblitzHref={wordblitzHref} arcadeHref={arcadeHref} />
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <button type="button" onClick={onToggleBookmark} aria-pressed={isBookmarked} className="min-h-11 rounded-full px-3 text-xs text-[var(--t1)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--p)]">{isBookmarked ? '북마크 해제' : '북마크 추가'}</button>
                <button type="button" onClick={onToggleFocus} aria-pressed={isFocusMode} className="min-h-11 rounded-full px-3 text-xs text-[var(--t1)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--p)]">집중 모드</button>
                {bookWordSetStats && <button type="button" onClick={onToggleInsight} className="min-h-11 rounded-full px-3 text-xs text-[var(--t1)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--p)]">학습 인사이트</button>}
                {hasChapterContext && <CompleteChapterButton textId={currentTextId} currentStatus={currentChapterStatus} completionHref={isUserBookGroup ? '/text?view=scripts' : '/my/books'} completionLabel={isUserBookGroup ? '내 글 목록으로' : 'BookVault로'} followUps={{ quizHref, reviewHref: flashcardHref }} />}
              </div>
            </div>}
          </div>}
          {!fullscreen?.active && hasChapterContext && <button type="button" onClick={() => setNavOpen(value => !value)} aria-label="목차" aria-expanded={navOpen} aria-controls="chapter-nav-popover" className="grid size-11 place-items-center rounded-[var(--r-sm)] text-[var(--t2)] hover:bg-[var(--bg2)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--p)]"><List size={16} aria-hidden /></button>}
          <div className="relative">
            <button type="button" onClick={() => setIsTypeOpen(o => !o)} aria-label="타이포 설정" aria-haspopup="dialog" aria-expanded={isTypeOpen} aria-controls={isTypeOpen ? typePopoverId : undefined}
              className="grid size-11 place-items-center rounded-[var(--r-sm)] text-[var(--t2)] hover:bg-[var(--bg2)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--p)]"><Type size={16} aria-hidden /></button>
            {isTypeOpen && <TypePopover id={typePopoverId} defaultPrefs={illustratedFocus ? ILLUSTRATED_READER_TYPE_DEFAULT : undefined} onClose={() => setIsTypeOpen(false)} />}
          </div>
          {fullscreen && <button type="button" onClick={fullscreen.toggle} aria-label={fullscreen.active ? '전체 화면 종료' : '전체 화면'} aria-pressed={fullscreen.active}
            className="grid size-11 place-items-center rounded-[var(--r-sm)] text-[var(--t2)] hover:bg-[var(--bg2)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--p)]">{fullscreen.active ? <Minimize size={16} aria-hidden /> : <Maximize size={16} aria-hidden />}</button>}
        </div>
        </div>
        {hasChapterContext && navOpen && <WorkspaceChapterNav bookTitle={book.title} bookAuthor={book.author} chapters={chapters.map<BookContextChapter>(chapter => ({ textId: chapter.textId, chapterIdx: chapter.chapterIdx, chapterTitle: chapter.chapterTitle, status: chapter.status as ChapterStatus }))} currentChapterIdx={currentChapterIdx!} onClose={() => setNavOpen(false)} />}
      </header>
    )
  }

  return (
    <header
      role="banner"
      className={`sticky top-0 z-30 flex flex-col border-b backdrop-blur-[20px] transition-all duration-[var(--dur-slower)] ${
        isFocusMode
          ? 'border-transparent bg-[color-mix(in_srgb,var(--reading-bg)_60%,transparent)]'
          : 'border-[var(--bd)] bg-[color-mix(in_srgb,var(--reading-bg)_90%,transparent)]'
      }`}
    >
      {/* ━━━ Row A — 정체성 + 액션 (단일 행) ━━━
          breadcrumb 제거 → 책제목/챕터 중복 해소(제목 1회·Ch.N/total 1회), back 은 화살표로,
          insight·더보기 중복 아이콘 제거(단어장 칩이 insight 트리거). */}
      <div
        className={`mx-auto flex w-full max-w-[1080px] items-center gap-x-3 gap-y-1 px-5 transition-[padding] duration-[var(--dur-slower)] sm:px-8 ${
          fullscreen ? 'flex-wrap sm:flex-nowrap' : ''
        } ${
          isFocusMode ? 'py-1' : 'py-2'
        }`}
      >
        {/* Back — 책(chapter context) 또는 라이브러리로.
            ⚠ /my/books/[bookId] 는 학습 재개 redirect 라우트 → /text 로 즉시 bounce (back 무효).
            도서 개요(챕터 그리드·단어장)로 가려면 /library/books/[bookId]?preview=1
            (preview=1 이 enroll 재개 redirect 우회 — page.tsx skipEnrollRedirect). */}
        <Link
          href={hasChapterContext && text.bookId ? `/library/books/${book.id}?preview=1` : isUserBookGroup ? '/text?view=scripts' : '/text'}
          aria-label={isUserBookGroup ? '내 글 목록으로 돌아가기' : hasChapterContext && text.bookId ? '책으로 돌아가기' : '라이브러리로 돌아가기'}
          className="inline-flex h-8 w-8 lg:h-11 lg:w-11 shrink-0 items-center justify-center rounded-[var(--r-md)] border border-transparent text-[var(--t2)] transition-all duration-[var(--dur-normal)] hover:border-[var(--bd)] hover:bg-[var(--bg)] hover:text-[var(--t1)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)]"
        >
          <ArrowLeft size={16} strokeWidth={2} aria-hidden />
        </Link>

        {/* Cover Mini */}
        <div
          className={`flex shrink-0 items-center justify-center rounded-[var(--r-sm)] shadow-[0_2px_6px_rgba(0,0,0,0.12)] transition-all duration-[var(--dur-slower)] ${
            isFocusMode ? 'h-7 w-5' : 'h-9 w-7'
          }`}
          style={{
            background: `linear-gradient(135deg, ${text.coverGradient.from} 0%, ${text.coverGradient.to} 100%)`,
          }}
          aria-hidden
        >
          <BookOpen size={13} strokeWidth={1.5} className="text-white/85" />
        </div>

        {/* Identity — 제목 + 인라인 메타 (단일 행) */}
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <h1
            className={`min-w-0 truncate font-english font-[600] leading-tight text-[var(--t1)] sm:max-w-[45%] sm:shrink-0 ${
              isFocusMode ? 'text-[14px]' : 'text-[15px]'
            }`}
          >
            {hasChapterContext ? book.title : text.title}
          </h1>
          {!isFocusMode && (
            <div className="flex min-w-0 items-center gap-2 font-body text-[11px] text-[var(--t2)]">
              <CEFRBadge level={(book?.cefrLevel ?? text.cefrLevel) as CEFRLevel} />
              {(book?.author ?? text.author) && (
                <span className="hidden truncate font-display font-[600] text-[var(--t2)] md:inline">
                  {book?.author ?? text.author}
                </span>
              )}
              {hasChapterContext && (
                <>
                  <span className="text-[var(--t2)]" aria-hidden>·</span>
                  <span className="shrink-0 font-mono tabular-nums text-[var(--t2)]">
                    Ch.{currentChapterIdx}/{totalChapters}
                  </span>
                  {completedCount > 0 && (
                    <span className="shrink-0 font-mono font-[700] tabular-nums text-[var(--learn-known)]">
                      ✓{completedCount}
                    </span>
                  )}
                  {bookWordSetStats && bookWordSetStats.total > 0 && (
                    <button
                      type="button"
                      onClick={onToggleInsight}
                      aria-label={`챕터 단어장 ${bookWordSetStats.subscribed} / ${bookWordSetStats.total} — 학습 인사이트 열기`}
                      className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center gap-1 rounded-[var(--r-full)] border border-[var(--bd)] bg-[var(--bg)] px-3 font-mono text-[11px] font-[700] text-[var(--t2)] transition-colors duration-[var(--dur-normal)] hover:border-[var(--p)] hover:bg-[color-mix(in_srgb,var(--p)_10%,transparent)] hover:text-[#6D28D9] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)]"
                    >
                      <Layers size={9} aria-hidden />
                      <span className="tabular-nums">
                        {bookWordSetStats.subscribed}/{bookWordSetStats.total}
                      </span>
                    </button>
                  )}
                </>
              )}
            </div>
          )}
        </div>

        {/* Page Indicator — chapter context 아닐 때만 (사용자 직접 입력) */}
        {!hasChapterContext && text.totalPages > 1 && (
          <div
            className={`hidden shrink-0 items-center gap-2 rounded-[var(--r-full)] border border-[var(--bd)] bg-[var(--bg)] px-3 py-1 font-mono text-[11px] font-[500] text-[var(--t2)] transition-opacity duration-[var(--dur-normal)] sm:flex ${
              isFocusMode ? 'opacity-60' : 'opacity-100'
            }`}
          >
            <span className="inline-block h-1 w-1 rounded-full bg-[var(--p)]" aria-hidden />
            <span>
              <strong className="font-[700] text-[var(--t1)]">{text.currentPage}</strong> /{' '}
              {text.totalPages}
            </span>
          </div>
        )}

        {/* Progress Dots — chapter context 아닐 때 (사용자 직접 입력 progress %) */}
        {!hasChapterContext && (
          <div className="hidden shrink-0 items-center gap-[4px] md:flex">
            {Array.from({ length: 10 }).map((_, i) => {
              const isFilled = i < filledDots
              const isPartial = i === filledDots && partialDot
              return (
                <span
                  key={i}
                  className="h-1.5 w-1.5 rounded-full transition-all duration-[var(--dur-slow)]"
                  style={{
                    background: isFilled
                      ? 'var(--p)'
                      : isPartial
                        ? 'linear-gradient(90deg, var(--p) 50%, var(--bg3) 50%)'
                        : 'var(--bg3)',
                  }}
                  aria-hidden
                />
              )
            })}
          </div>
        )}

        {/* Actions toolbar — 북마크 · 타이포 · 집중 (insight·더보기 중복 제거) */}
        <div role="toolbar" aria-label="액션" className={`flex shrink-0 items-center gap-1 ${
          fullscreen ? 'basis-full flex-wrap justify-end sm:basis-auto sm:flex-nowrap' : ''
        }`}>
          {/* Bookmark */}
          <button
            type="button"
            onClick={onToggleBookmark}
            aria-label={isBookmarked ? '북마크 해제' : '북마크 추가'}
            aria-pressed={isBookmarked}
            className={`inline-flex h-8 w-8 lg:h-11 lg:w-11 items-center justify-center rounded-[var(--r-md)] border transition-all duration-[var(--dur-normal)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--p)] ${
              isBookmarked
                ? 'border-[color-mix(in_srgb,var(--active)_25%,transparent)] bg-[var(--active-light)] text-[var(--active)]'
                : 'border-transparent bg-transparent text-[var(--t2)] hover:border-[var(--bd)] hover:bg-[var(--bg)] hover:text-[var(--t1)]'
            }`}
          >
            <Bookmark
              size={16}
              strokeWidth={1.75}
              fill={isBookmarked ? 'currentColor' : 'none'}
              aria-hidden
            />
          </button>

          {/* Type */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setIsTypeOpen((o) => !o)}
              aria-label="타이포 설정"
              aria-haspopup="dialog"
              aria-expanded={isTypeOpen}
              aria-controls={isTypeOpen ? typePopoverId : undefined}
              className="inline-flex h-8 w-8 lg:h-11 lg:w-11 items-center justify-center rounded-[var(--r-md)] border border-transparent bg-transparent text-[var(--t2)] transition-all duration-[var(--dur-normal)] hover:border-[var(--bd)] hover:bg-[var(--bg)] hover:text-[var(--t1)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--p)]"
            >
              <Type size={16} strokeWidth={1.75} aria-hidden />
            </button>
            {isTypeOpen && <TypePopover id={typePopoverId} onClose={() => setIsTypeOpen(false)} />}
          </div>

          {/* Focus */}
          <button
            type="button"
            onClick={onToggleFocus}
            aria-label="집중 모드"
            aria-pressed={isFocusMode}
            className={`inline-flex h-8 w-8 lg:h-11 lg:w-11 items-center justify-center rounded-[var(--r-md)] border transition-all duration-[var(--dur-normal)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--p)] ${
              isFocusMode
                ? 'border-[color-mix(in_srgb,var(--p)_25%,transparent)] bg-[var(--p-light)] text-[var(--on-p-tint)]'
                : 'border-transparent bg-transparent text-[var(--t2)] hover:border-[var(--bd)] hover:bg-[var(--bg)] hover:text-[var(--t1)]'
            }`}
          >
            <Focus size={16} strokeWidth={1.75} aria-hidden />
          </button>

          {fullscreen && (
            <button
              type="button"
              onClick={fullscreen.toggle}
              aria-pressed={fullscreen.active}
              aria-label={fullscreen.active ? '전체 화면 종료' : '전체 화면'}
              title={fullscreen.active ? '전체 화면 종료' : '전체 화면'}
              className="inline-flex size-11 shrink-0 items-center justify-center rounded-[var(--r-md)] border border-transparent text-[var(--t2)] hover:border-[var(--bd)] hover:bg-[var(--bg)] hover:text-[var(--t1)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--p)] aria-pressed:bg-[var(--p-light)] aria-pressed:text-[var(--p)]"
            >
              {fullscreen.active ? <Minimize size={16} aria-hidden /> : <Maximize size={16} aria-hidden />}
            </button>
          )}

          {/* Chapter nav + 완료 — chapter context only */}
          {hasChapterContext && (
            <>
              <span className="mx-1 hidden h-4 w-px bg-[var(--bd)] md:inline-block" aria-hidden />

              <ChapterNavButton chapter={prevChapter} direction="prev" label="이전 장" />
              <button
                type="button"
                onClick={() => setNavOpen((v) => !v)}
                aria-expanded={navOpen}
                aria-controls="chapter-nav-popover"
                className="inline-flex min-h-[28px] lg:min-h-11 items-center gap-1 rounded-[var(--r-sm)] border border-[var(--bd)] bg-[var(--bg)] px-2 font-display text-[11px] font-[600] text-[var(--t2)] transition-colors duration-[var(--dur-normal)] ease-[var(--ease)] hover:bg-[var(--bg2)] hover:text-[var(--t1)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)]"
              >
                <List size={11} aria-hidden />
                목차
              </button>
              <ChapterNavButton chapter={nextChapter} direction="next" label="다음 장" />
              <span className="ml-0.5" />
              <CompleteChapterButton
                textId={currentTextId}
                currentStatus={currentChapterStatus}
                completionHref={isUserBookGroup ? '/text?view=scripts' : '/my/books'}
                completionLabel={isUserBookGroup ? '내 글 목록으로' : 'BookVault로'}
                followUps={{ quizHref, reviewHref: flashcardHref }}
              />
            </>
          )}
        </div>
      </div>

      {/* ━━━ Row 3 — ModePills (학습 도구 선택) ━━━ */}
      <ModePills
        textId={currentTextId}
        currentMode={currentMode}
        illustratedPageNumber={illustratedPageNumber}
        modeStatus={modeStatus}
        isFocusMode={isFocusMode}
        wordsHref={wordsHref}
        flashcardHref={flashcardHref}
        quizHref={quizHref}
        wordblitzHref={wordblitzHref}
        arcadeHref={arcadeHref}
      />

      {hasChapterContext && navOpen && (
        <WorkspaceChapterNav
          bookTitle={book.title}
          bookAuthor={book.author}
          chapters={chapters.map<BookContextChapter>((c) => ({
            textId: c.textId,
            chapterIdx: c.chapterIdx,
            chapterTitle: c.chapterTitle,
            status: c.status as ChapterStatus,
          }))}
          currentChapterIdx={currentChapterIdx!}
          onClose={() => setNavOpen(false)}
        />
      )}
    </header>
  )
}

// ─────────────────────────────────────────────
// Sub
// ─────────────────────────────────────────────

function ChapterNavButton({
  chapter,
  direction,
  label,
}: {
  chapter: ChapterNavItem | null
  direction: 'prev' | 'next'
  label: string
}) {
  const Icon = direction === 'prev' ? ChevronLeft : ChevronRight

  if (!chapter) {
    return (
      <button
        type="button"
        disabled
        aria-label={label}
        className="inline-flex h-8 w-8 lg:h-11 lg:w-11 items-center justify-center rounded-[var(--r-sm)] text-[var(--t5)] opacity-40"
      >
        <Icon size={14} aria-hidden />
      </button>
    )
  }

  return (
    <Link
      href={`/text/${chapter.textId}?mode=read`}
      aria-label={`${label} — Chapter ${chapter.chapterIdx}`}
      className="inline-flex h-8 w-8 lg:h-11 lg:w-11 items-center justify-center rounded-[var(--r-sm)] text-[var(--t2)] transition-colors duration-[var(--dur-normal)] ease-[var(--ease)] hover:bg-[var(--bg2)] hover:text-[var(--t1)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)]"
    >
      <Icon size={14} aria-hidden />
    </Link>
  )
}
