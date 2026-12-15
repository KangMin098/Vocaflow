// apps/web/src/app/(main)/text/[id]/page.tsx
// @form: 채색 지문 — 지문 자체가 조작면, 단어 밑줄 두께 3/2/1px = 망각도 (형태 문법 F1)

'use client'

import Link from 'next/link'
import { readerScopeQuery, readerWordsHref } from '@/lib/wordvault/source-filter'
import { useRouter, useSearchParams } from 'next/navigation'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight } from 'lucide-react'

import { SpellForge } from '@/components/spellforge/SpellForge'
import { GameViewerGate } from '@/components/game/GameViewerGate'
import { ExtractionPanel } from '@/components/text-extract/ExtractionPanel'
import { ChapterBottomNav } from '@/components/workspace/ChapterBottomNav'
import { FloatingAudioPlayer } from '@/components/workspace/FloatingAudioPlayer'
import { useTTS, type SentenceItem } from '@/lib/workspace/tts-controller'
import { useReaderEvidenceAnchor } from '@/lib/scriptquiz/reader-anchor-context'
import { chapterSourceAction, chapterSourceIdentity, nextChapterQuizRequest, visibleChapterSourceAnchor } from '@/components/library/reader/ChapterLevelWords'
import { useShadowSession } from '@/lib/workspace/use-shadow-session'
import { FloatingSparkle } from '@/components/workspace/FloatingSparkle'
import { InsightPanel } from '@/components/workspace/InsightPanel'
import { KeyboardHints } from '@/components/workspace/KeyboardHints'
import { Pagination } from '@/components/workspace/Pagination'
import { ReadingUniverse } from '@/components/workspace/ReadingUniverse'
import { WordRail, groupRailWords } from '@/components/workspace/WordRail'
import { RecallCard } from '@/components/workspace/RecallCard'
import { ShadowReadAlong } from '@/components/workspace/ShadowReadAlong'
import { IllustratedBookNav, IllustratedBookPlayerNav, IllustratedBookSpread, prepareIllustratedPageTurn } from '@/components/library/reader/IllustratedBookSpread'
import { scrollReaderSentence } from '@/lib/reader/scroll-sentence'
import { SupportGloss } from '@/components/workspace/SupportGloss'
import { WordLookupPopover, type WordLookupCloseReason } from '@/components/library/reader/WordLookupPopover'
import { UnifiedHeader } from '@/components/workspace/UnifiedHeader'
import type { ChapterDisplayStatus } from '@/components/workspace/CompleteChapterButton'

import { useFocusMode } from '@/hooks/useFocusMode'
import { useKeyboardShortcuts } from '@/hooks/useKeyboardShortcuts'
import { useReaderFullscreen } from '@/hooks/useReaderFullscreen'

import { actionToHref } from '@/lib/recommend/next-action.mock'
import { useNextAction } from '@/lib/recommend/use-next-action'

import type { LibraryText, ModeKey, ModeStatus, Word } from '@/types/library'
import type { SpellForgeWord } from '@/types/spellforge'
import type { SupportToken } from '@/lib/workspace/support'

import {
  useTextContent,
  type TextParagraph,
} from './text-content-context'
import { useTextBookmark, type BookmarkNotice } from '@/lib/text-viewer/bookmark'
import { illustratedPageHref, illustratedSceneNavigation, scarletChapterEdges, SCARLET_BOOK_ID, SCARLET_ILLUSTRATED_CHAPTER, sliceIllustratedParagraphs, type IllustratedSceneTarget } from '@/lib/reader/illustrated-pages'
import { useToast } from '@/components/ui/Toast'
import { annotateSupport } from './text-content-helpers'
import { chapterProgressPercent } from './chapter-progress'
import { ArticlePracticeEntry } from './article-practice-entry'
import { ArticleAttributionBlock } from '@/components/articles/ArticleAttributionBlock'


const MODE_STATUS: Record<ModeKey, ModeStatus> = {
  listen: 'done',
  read: 'done',
  comic: 'pending',
  shadow: 'pending',
  words: 'active',
  flashcard: 'pending',
  pairflip: 'pending',
  dictation: 'pending',
  spellforge: 'pending',
  wordblitz: 'pending',
  arcade: 'pending',
  quiz: 'pending',
}


interface PageProps {
  params: { id: string }
}

// A natural end can hand off playback to one exact destination in this tab, even across page remounts.
let illustratedPlaybackHandoff: { target: IllustratedSceneTarget; source: 'browser' | 'librivox' } | null = null
let activeIllustratedReader: object | null = null

export default function WorkspacePage({ params }: PageProps) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const currentMode = (searchParams.get('mode') ?? 'read') as ModeKey
  const currentPage = parseInt(searchParams.get('page') ?? '1', 10)

  // layout.tsx 가 v_text_content 에서 실 데이터를 주입한다.
  //   못 찾으면 layout 이 notFound() 로 끝내므로 여기 도달하면 컨텍스트는 반드시 있다.
  //   (예전엔 여기서 「위대한 개츠비」 목업으로 메웠다 — B1)
  const ctx = useTextContent()

  const text: LibraryText = useMemo(() => {
    const t = ctx.text
    // 실 데이터 기반 진척률: chapter list 에서 completed 비율
    const progressPercent = chapterProgressPercent(ctx.chapters, ctx.textId, ctx.currentChapterStatus)
    return {
      id: params.id,
      title: t.title ?? '',
      author: t.author ?? '',
      cefrLevel: t.cefrLevel ?? 'B1',
      category: ctx.libraryBookId ? '라이브러리' : '직접 입력',
      preview: '',
      wordCount: typeof t.wordCount === 'number' ? t.wordCount : 0,
      progressPercent,
      totalPages: t.totalPages ?? 1,
      currentPage,
      // Reading Room 정합 — navy ink → deep ink (잉크 두 단계)
      coverGradient: { from: 'var(--p)', to: 'var(--p-dark)' },
      addedAt: new Date(),
      lastStudiedAt: null,
      // 실제 값은 아래 useEffect 가 texts.is_bookmarked 에서 읽어 온다.
      isBookmarked: false,
      bookId: ctx.libraryBookId,
    }
  }, [ctx, params.id, currentPage])

  // Chapter 메타 — ReadingUniverse 상단 kicker + 하단 풋터 공용
  const chapterMeta = useMemo(() => {
    // 라이브러리 도서이면 "Chapter N", 사용자 텍스트면 텍스트 title 그대로
    const label =
      ctx.libraryBookId && ctx.chapterIdx != null
        ? `Chapter ${ctx.chapterIdx}`
        : (ctx.text.title ?? '').trim()
    if (!label) return undefined
    const wc = ctx.text.wordCount ?? 0
    // 영어 학습자 평균 ~ 150wpm — 1분 이하 0으로 처리
    const readingMinutes = wc > 0 ? Math.max(1, Math.round(wc / 150)) : 0
    return { label, readingMinutes }
  }, [ctx])

  const paragraphs: TextParagraph[] = useMemo(
    () => annotateSupport(ctx.paragraphs),
    [ctx],
  )

  // T-0209 — ScriptQuiz 복기 「글에서 이 문장 보기」 로 왔으면(같은 탭 · 같은 글 · 같은 본문 해시) 그 근거 문장 id 를 한 번 꺼낸다.
  //   표에서 하나에 맞지 않으면(-1) 없음 — 지금처럼 첫머리. 꺼낸 뒤 지우므로 새로 고침 · 다른 글에서는 다시 쓰지 않는다.
  //   「옮김」 은 이 페이지가 기억한다 — 읽기 ↔ Spell 등 모드 전환으로 Reader 가 다시 마운트돼도 스크롤 · 초점은 한 번만(Codex P2).
  const { anchorSentenceId, anchorAutoMove, onAnchorMoved } = useReaderEvidenceAnchor(ctx.textId, ctx.evidenceAnchor)
  const chapterSentences = useMemo(() => paragraphs.flatMap((p) => p.sentences.map((s) => ({ id: s.id, text: s.parts.map((part) => part.text).join('') }))), [paragraphs])
  const chapterSourceContext = useMemo(() => chapterSourceIdentity({ ownerId: ctx.ownerId, bookId: ctx.libraryBookId, chapterIdx: ctx.chapterIdx, textId: ctx.textId }, chapterSentences), [ctx.ownerId, ctx.libraryBookId, ctx.chapterIdx, ctx.textId, chapterSentences])
  const quizRequest = useRef<ReturnType<typeof nextChapterQuizRequest> | null>(null)
  quizRequest.current = nextChapterQuizRequest(quizRequest.current, anchorSentenceId, anchorAutoMove)
  const quizGeneration = quizRequest.current.generation
  const sourceContextRef = useRef(chapterSourceContext)
  sourceContextRef.current = chapterSourceContext
  const sourceReaderRef = useRef<HTMLDivElement>(null)
  const [chapterAnchor, setChapterAnchor] = useState<{ context: string; sentenceId: number; quizGeneration: number } | null>(null)
  const chapterAnchorSentenceId = visibleChapterSourceAnchor(chapterAnchor, chapterSourceContext, quizGeneration)
  const visibleChapterAnchor = chapterAnchorSentenceId !== null ? chapterAnchor : null
  const readingMode = currentMode === 'read' || currentMode === 'listen' ? currentMode : null
  const illustrationParam = searchParams.get('illustration')
  const illustratedPage = readingMode && !visibleChapterAnchor
    ? ctx.illustratedPages?.find((page) => String(page.number) === illustrationParam) ?? (!illustrationParam ? ctx.illustratedPages?.[0] : undefined)
    : undefined
  const isScarlet = ctx.libraryBookId === SCARLET_BOOK_ID
  const sceneMotionOff = searchParams.get('sceneMotion') === 'off'
  const persistentFullscreen = searchParams.get('readerFullscreen') === '1'
  const changeIllustratedFullscreen = useCallback((active: boolean) => {
    if (!readingMode) return
    router.replace(illustratedPageHref(ctx.textId, illustratedPage?.number, readingMode, { fullscreen: active, sceneMotionOff }), { scroll: false })
  }, [router, ctx.textId, illustratedPage?.number, readingMode, sceneMotionOff])
  const fullscreenControl = useMemo(() => readingMode && (illustratedPage || persistentFullscreen)
    ? { active: persistentFullscreen, change: changeIllustratedFullscreen }
    : undefined, [readingMode, illustratedPage, persistentFullscreen, changeIllustratedFullscreen])
  const { isFullscreen, isViewportFullscreen, exitFullscreen, toggleFullscreen } = useReaderFullscreen(sourceReaderRef, fullscreenControl)
  const chapterChoices = useMemo(
    () => [...ctx.chapters].sort((left, right) => left.chapterIdx - right.chapterIdx),
    [ctx.chapters],
  )
  const sceneNav = useMemo(() => illustratedSceneNavigation(
    ctx.textId, ctx.chapterIdx, chapterChoices, ctx.illustratedChapterEdges ?? (isScarlet ? scarletChapterEdges() : []),
    ctx.illustratedPages ?? [], illustratedPage?.number,
  ), [ctx.textId, ctx.chapterIdx, ctx.illustratedChapterEdges, ctx.illustratedPages, chapterChoices, isScarlet, illustratedPage?.number])
  const sceneHref = (target: { textId: string; number?: number }) => illustratedPageHref(target.textId, target.number, readingMode ?? 'read', { fullscreen: isFullscreen, sceneMotionOff })
  const [illustrationClue, setIllustrationClue] = useState<{ textId: string; page: number } | null>(null)
  const visibleIllustrationClue = illustrationClue?.textId === ctx.textId && illustrationClue.page === illustratedPage?.number
    ? illustrationClue
    : null
  const illustrationChapterTextId = readingMode
    ? ctx.illustratedPages?.length
      ? ctx.textId
      : ctx.libraryBookId === SCARLET_BOOK_ID ? ctx.chapters.find((chapter) => chapter.chapterIdx === SCARLET_ILLUSTRATED_CHAPTER)?.textId : undefined
    : undefined
  const railGroups = useMemo(() => groupRailWords(paragraphs), [paragraphs])
  const readingParagraphs = useMemo(
    () => illustratedPage ? sliceIllustratedParagraphs(paragraphs, illustratedPage) : paragraphs,
    [paragraphs, illustratedPage],
  )
  // Explicit requests may revisit the same sentence. Keep Quiz's once-only anchor movement unchanged.
  useEffect(() => {
    if (!visibleChapterAnchor && !visibleIllustrationClue) return
    const request = requestAnimationFrame(() => {
      if (visibleChapterAnchor && sourceContextRef.current !== visibleChapterAnchor.context) return
      const target = sourceReaderRef.current?.querySelector<HTMLElement>('[data-evidence-anchor]')
      if (target) scrollReaderSentence(target)
      target?.focus({ preventScroll: true })
    })
    return () => cancelAnimationFrame(request)
  }, [visibleChapterAnchor, visibleIllustrationClue])

  // Chapter 내 학습 단어 카운트 (참고 풋터용)
  const wordsOnPage = useMemo(() => {
    let count = 0
    for (const p of paragraphs) {
      for (const s of p.sentences) {
        for (const part of s.parts) if (part.word) count++
      }
    }
    return count
  }, [paragraphs])

  // §17.3 추천 축 (3곳 중 1곳: FloatingSparkle) — 실 사용자 상태 기반 (decide P1~P4)
  const recommendation = useNextAction()
  const recommendationHref = useMemo(() => actionToHref(recommendation), [recommendation])

  // "단어" 모드 목적지: WordVault Browse 풀스크린 + 현재 chapter 단어장 자동 활성
  //   · 라이브러리 도서 chapter (단어장 발행됨) → filter=set:{setId} + book/chapter query
  //     - ScriptsChipNav 자동 활성 + SessionFrame resource (book › Chapter N)
  //     - Browse 안에서 prev/next chapter nav 가능 (allChapterWordSets 전달)
  //   · 라이브러리 도서 chapter (단어장 없음)   → filter=text:{textId}
  //   · 사용자 스크립트                        → filter=text:{textId}  (접두어 없으면 Browse 가 전체를 보였다)
  //   · ctx 없음                               → 전체
  const wordsHref = useMemo(
    () => readerWordsHref(ctx),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ctx?.currentChapterWordSet, ctx?.libraryBookId, ctx?.chapterIdx, ctx?.textId],
  )

  // 게임 모드(카드·블리츠) 자료 스코프 — wordsHref 와 동일 규칙.
  //   · 도서 챕터(단어장 발행됨) → ?set={setId}  (shared_words)
  //   · 사용자 스크립트          → ?text={textId} (vocabularies)
  //   · ctx 없음(스코프 X)       → null → 각 모듈 일반 허브로
  const scopeQuery = useMemo(
    () => readerScopeQuery(ctx),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ctx?.currentChapterWordSet, ctx?.libraryBookId, ctx?.chapterIdx, ctx?.textId],
  )

  const flashcardHref = scopeQuery ? `/flashcard/play${scopeQuery}` : '/flashcard'
  // 퀴즈는 단어 스코프가 아니라 **이 글**로 연다 — 도서 챕터면 그 챕터 퀴즈 + 본문(text), 사용자 글이면 그 글의 퀴즈.
  //   본문은 퀴즈 화면이 본인 texts 행을 다시 확인한 뒤에만 읽는다(채점 뒤 근거 문장 짚기, T-0193).
  const quizHref = useMemo(() => {
    if (!ctx?.textId) return undefined
    if (ctx.libraryBookId && ctx.chapterIdx != null) {
      const qs = new URLSearchParams({ book: ctx.libraryBookId, ch: String(ctx.chapterIdx), text: ctx.textId })
      return `/scriptquiz/play?${qs.toString()}`
    }
    return `/scriptquiz/play?text=${encodeURIComponent(ctx.textId)}`
  }, [ctx?.textId, ctx?.libraryBookId, ctx?.chapterIdx])
  const wordblitzHref = scopeQuery ? `/play/wordblitz${scopeQuery}` : '/wordblitz'
  // 아케이드 허브로 같은 스코프를 넘긴다 — 허브가 ?set/?text 를 받아 19종 카드 전부에
  // 실어주므로(v07.8), 이 pill 하나로 이 자료의 단어가 모든 게임에 연결된다.
  const arcadeHref = scopeQuery ? `/arcade${scopeQuery}` : '/arcade'

  // 직접 스크립트 단어 추출용 — paragraphs 로부터 원문 재구성 (ExtractionPanel tokenize 입력)
  const scriptContent = useMemo(
    () =>
      paragraphs
        .map((p) => p.sentences.map((s) => s.parts.map((pt) => pt.text).join('')).join(' '))
        .join('\n\n'),
    [paragraphs],
  )

  // Hooks
  const { isFocusMode, toggle: toggleFocus } = useFocusMode()

  const toast = useToast()

  // State
  // T-0398 — 북마크는 loading · known · unavailable. 모르는 동안 false 로 보이게 두고 누르면 지우는 일이 없게, 쓰기는 known 일 때만.
  const onBookmarkNotice = useCallback(
    (n: BookmarkNotice) => {
      if (n.kind === 'save_failed') toast.error(n.error, { title: '북마크를 저장하지 못했어요' })
      else if (n.state === 'loading') toast.info('북마크 상태를 확인하는 중이에요. 잠시 뒤 다시 눌러 주세요.')
      else toast.warning('북마크 상태를 불러오지 못해 바꾸지 않았어요. 새로고침한 뒤 다시 시도해 주세요.')
    },
    [toast],
  )
  const { bookmark, isBookmarked, toggle: handleBookmarkToggle } = useTextBookmark(text.id, onBookmarkNotice)
  const [isInsightOpen, setIsInsightOpen] = useState(false)
  const sourceSentenceAction = useCallback((sentence: string) => chapterSourceAction(
    sentence, chapterSentences, chapterSourceContext, () => sourceContextRef.current,
    (sentenceId) => {
      if (!chapterSourceContext) return
      setChapterAnchor({ context: chapterSourceContext, sentenceId, quizGeneration })
      setIsInsightOpen(false)
    },
  ), [chapterSentences, chapterSourceContext, quizGeneration])
  const [recallWord, setRecallWord] = useState<Word | null>(null)
  const [recallAnchor, setRecallAnchor] = useState<DOMRect | null>(null)
  // 그림책 단어 학습 카드의 시각 단서 (Dual Coding)
  const [recallIllustration, setRecallIllustration] = useState<string | null>(null)
  const [supportToken, setSupportToken] = useState<SupportToken | null>(null)
  const [supportAnchor, setSupportAnchor] = useState<DOMRect | null>(null)
  const [lookupSurface, setLookupSurface] = useState<string | null>(null)
  const [lookupAnchor, setLookupAnchor] = useState<DOMRect | null>(null)
  // T-0331 — 키보드 낱말 고르기로 연 창만: 누른 단추(초점 복귀) · 연 범위. 다른 길(학습 카드 · 지원 · 본문 누름)로 열면 버린다.
  const [lookupKeyboardScope, setLookupKeyboardScope] = useState<string | null>(null)
  const lookupOpenerRef = useRef<HTMLElement | null>(null)
  const tts = useTTS()
  const { playFromMode, stop: stopTts } = tts
  // v06.32 — 듣기 player 항상 가시화 (사용자 명시 요청)
  const [audioVisible, setAudioVisible] = useState(true)

  // 저장된 북마크 읽기 · 토글 · 되돌림은 useTextBookmark(lib/text-viewer/bookmark) 가 한다 — 늦은 읽기는 사용자 토글을 덮지 않는다.

  // v06.x — 듣기 소스: 브라우저 TTS(문장/단락) vs LibriVox 원어민 보이스(챕터 전체)
  // 현재 챕터에 연결된 보이스가 있을 때만 LibriVox 선택 가능.
  const chapterAudio = ctx?.chapterAudio ?? null
  const [audioSource, setAudioSource] = useState<'browser' | 'librivox'>('browser')
  // 사용자 명시 선택은 챕터 이동 후에도 기억 (LS). 문장 클릭으로 인한 전환은 비저장.
  useEffect(() => {
    try {
      const saved = localStorage.getItem('vocaflow:audio:source')
      if (saved === 'librivox' || saved === 'browser') setAudioSource(saved)
    } catch {
      // localStorage 차단 — 기본값 browser
    }
  }, [])
  const handleSourceChange = useCallback((s: 'browser' | 'librivox') => {
    setAudioSource(s)
    try {
      localStorage.setItem('vocaflow:audio:source', s)
    } catch {
      // silent
    }
  }, [])
  // 연결된 보이스가 없으면 항상 브라우저 (LibriVox 선택 무효화)
  const effectiveSource: 'browser' | 'librivox' = chapterAudio ? audioSource : 'browser'
  const [autoPlayNativeAt, setAutoPlayNativeAt] = useState<IllustratedSceneTarget | null>(null)

  // 🚨 워크스페이스 진입 즉시 + 매번 body 상태 강제 reset (다른 페이지 stale 누적 차단)
  // — sidebar / ModePills 클릭 결함 안전망. v06.34 — 진단 출력 추가.
  useEffect(() => {
    // 마운트 시점 진단 출력 (개발자가 콘솔에서 확인 가능)
    if (process.env.NODE_ENV !== 'production') {
      const stale = {
        overflow: document.body.style.overflow,
        focusMode: document.body.classList.contains('focus-mode'),
        pointerEvents: document.body.style.pointerEvents,
        overlays: document.querySelectorAll(
          '.fixed.inset-0.pointer-events-auto, [role="dialog"]:not([aria-hidden="true"])',
        ).length,
      }
      if (
        stale.overflow === 'hidden' ||
        stale.focusMode ||
        stale.pointerEvents === 'none' ||
        stale.overlays > 0
      ) {
        // eslint-disable-next-line no-console
        console.warn('[workspace] body stale detected on mount — forcing reset:', stale)
      }
    }
    // 강제 reset (3중)
    document.body.style.overflow = ''
    document.body.style.pointerEvents = ''
    document.body.classList.remove('focus-mode')
    // raf 1 프레임 후 한 번 더 (다른 cleanup 보다 늦게 실행 보장)
    const id = requestAnimationFrame(() => {
      document.body.style.overflow = ''
      document.body.style.pointerEvents = ''
      document.body.classList.remove('focus-mode')
    })
    return () => cancelAnimationFrame(id)
  }, [])

  // Word handlers
  // PC 낱말 레일(≥1280) — 마지막으로 고른 학습 단어. 팝오버가 닫혀도 레일엔 남는다.
  const [railWord, setRailWord] = useState<Word | null>(null)
  const handleRailJump = useCallback((word: Word) => {
    setRailWord(word)
    const el = document.querySelector<HTMLElement>(`[data-word="${CSS.escape(word.id)}"]`)
    if (!el) return
    el.scrollIntoView({ behavior: 'smooth', block: 'center' })
    el.focus({ preventScroll: true })
  }, [])

  const handleWordHover = useCallback(
    (word: Word, anchorRect: DOMRect, illustrationUrl?: string) => {
      setRailWord(word)
      // 팝오버 상호배타 — 학습 카드 열 때 지원 gloss·사전 lookup 닫기
      setSupportToken(null)
      setSupportAnchor(null)
      setLookupSurface(null)
      setLookupAnchor(null)
      setLookupKeyboardScope(null)
      lookupOpenerRef.current = null
      setRecallWord(word)
      setRecallAnchor(anchorRect)
      setRecallIllustration(illustrationUrl ?? null)
    },
    [],
  )

  const handleRecallClose = useCallback(() => {
    setRecallWord(null)
    setRecallAnchor(null)
    setRecallIllustration(null)
  }, [])

  // 읽기-중 이해 지원 — RecallCard 와 분리된 수동 gloss (학습 플로우 진입 없음)
  const handleSupportTap = useCallback((support: SupportToken, anchorRect: DOMRect) => {
    setRecallWord(null)
    setRecallAnchor(null)
    setLookupSurface(null)
    setLookupAnchor(null)
    setLookupKeyboardScope(null)
    lookupOpenerRef.current = null
    setSupportToken(support)
    setSupportAnchor(anchorRect)
  }, [])

  const handleSupportClose = useCallback(() => {
    setSupportToken(null)
    setSupportAnchor(null)
  }, [])

  // T-0331 — 지금 자료 범위 = 글 id + 지금 그린 문단 내용(새 DB 필드 없음). 키보드로 연 창은 이 범위가 같을 때만 그린다(렌더 중 판정 — effect 전에 낡은 창이 보이지 않는다).
  const lookupScope = useMemo(
    () => JSON.stringify([ctx.textId, readingParagraphs.map((p) => p.sentences.map((s) => s.parts.map((part) => part.text)))]),
    [ctx.textId, readingParagraphs],
  )
  const lookupScopeRef = useRef(lookupScope)
  lookupScopeRef.current = lookupScope
  useEffect(() => {
    return () => {
      // 언마운트 뒤 늦은 초점 복귀 무동작
      lookupOpenerRef.current = null
      lookupScopeRef.current = ''
    }
  }, [])

  // 평범한 단어 클릭 — 사전 lookup (학습 대상·노이즈 아님). SRS·단어장 진입 없음.
  // 본문 누름은 두 인자(opener 없음) — 키보드 opener 를 버린다. 키보드 낱말 고르기는 opener 와 함께 와서 비모달 초점 창을 연다.
  const handleWordLookup = useCallback((surface: string, anchorRect: DOMRect, opener?: HTMLElement) => {
    setRecallWord(null)
    setRecallAnchor(null)
    setSupportToken(null)
    setSupportAnchor(null)
    lookupOpenerRef.current = opener ?? null
    setLookupKeyboardScope(opener ? lookupScopeRef.current : null)
    setLookupSurface(surface)
    setLookupAnchor(anchorRect)
  }, [])

  const handleLookupClose = useCallback((reason?: WordLookupCloseReason) => {
    const opener = lookupOpenerRef.current
    const scope = lookupScopeRef.current
    lookupOpenerRef.current = null
    setLookupKeyboardScope(null)
    setLookupSurface(null)
    setLookupAnchor(null)
    // Esc · 닫기 단추만 연 단추로 되돌린다(스크롤 없이). 바깥 누름 · Tab 이탈 · 스크롤은 사용자가 옮긴 곳에 둔다.
    if (!opener || (reason !== 'escape' && reason !== 'button')) return
    requestAnimationFrame(() => {
      if (lookupScopeRef.current !== scope || !opener.isConnected) return
      opener.focus({ preventScroll: true })
    })
  }, [])

  // 키보드로 연 창인데 범위가 바뀌었으면 그리지 않는다
  const lookupStale = lookupKeyboardScope !== null && lookupKeyboardScope !== lookupScope
  useEffect(() => {
    if (lookupStale) handleLookupClose()
  }, [lookupStale, handleLookupClose])

  const sceneNumber = illustratedPage?.number
  const sceneKey = sceneNumber === undefined ? null : `${ctx.textId}:${sceneNumber}`
  const previousIllustration = useRef(sceneKey)
  const illustratedReader = useRef({})
  useEffect(() => {
    if (previousIllustration.current === sceneKey) return
    previousIllustration.current = sceneKey
    setIllustrationClue(null)
    stopTts()
    handleLookupClose()
    handleRecallClose()
    handleSupportClose()
  }, [sceneKey, stopTts, handleLookupClose, handleRecallClose, handleSupportClose])
  useEffect(() => {
    if (!sceneKey) return
    const reader = illustratedReader.current
    const element = sourceReaderRef.current
    if (activeIllustratedReader && activeIllustratedReader !== reader) stopTts()
    activeIllustratedReader = reader
    return () => {
      queueMicrotask(() => {
        if (element?.isConnected || activeIllustratedReader !== reader) return
        activeIllustratedReader = null
        stopTts()
      })
    }
  }, [sceneKey, stopTts])

  // v06.32 — paragraphs → SentenceItem[] (TTS controller queue)
  const sentenceItems: SentenceItem[] = useMemo(() => {
    const items: SentenceItem[] = []
    readingParagraphs.forEach((p) => {
      p.sentences.forEach((s) => {
        const text = s.parts.map((part) => part.text).join('')
        items.push({
          paragraphId: String(p.id),
          sentenceIdx: s.id,
          text,
        })
      })
    })
    return items
  }, [readingParagraphs])

  function prepareManualNavigation() {
    illustratedPlaybackHandoff = null
    setAutoPlayNativeAt(null)
    setChapterAnchor(null)
    stopTts()
  }

  const queuedScene = useRef<{ target: { textId: string; number?: number }; direction: 'previous' | 'next' } | null>(null)
  const sceneTimer = useRef<ReturnType<typeof setTimeout>>()
  useEffect(() => () => clearTimeout(sceneTimer.current), [ctx.textId])
  function queueSceneTarget(target: { textId: string; number?: number }, direction: 'previous' | 'next') {
    queuedScene.current = { target, direction }
    clearTimeout(sceneTimer.current)
    sceneTimer.current = setTimeout(() => {
      const request = queuedScene.current
      queuedScene.current = null
      if (!request || (request.target.textId === ctx.textId && request.target.number === illustratedPage?.number)) return
      prepareManualNavigation()
      prepareIllustratedPageTurn(request.target.textId, request.target.number, request.direction)
      router.push(sceneHref(request.target), { scroll: false })
    }, 100)
  }
  function navigateScene(direction: 'previous' | 'next') {
    const pending = queuedScene.current
    if (pending && pending.target.textId !== ctx.textId) {
      if (pending.direction !== direction && illustratedPage) queueSceneTarget({ textId: ctx.textId, number: illustratedPage.number }, direction)
      return
    }
    const nav = pending ? illustratedSceneNavigation(ctx.textId, ctx.chapterIdx, chapterChoices,
      ctx.illustratedChapterEdges ?? (isScarlet ? scarletChapterEdges() : []), ctx.illustratedPages ?? [], pending.target.number) : sceneNav
    const target = direction === 'previous' ? nav.previous : nav.next
    if (target) queueSceneTarget(target, direction)
  }

  const queueEndRef = useRef<(source: 'browser' | 'librivox') => void>(() => {})
  queueEndRef.current = (source) => {
    const target = source === 'browser' ? sceneNav.next : sceneNav.nextChapter
    if (!target || !illustratedPage || !readingMode) return
    const handoff = { target, source }
    illustratedPlaybackHandoff = handoff
    window.setTimeout(() => {
      if (illustratedPlaybackHandoff === handoff) illustratedPlaybackHandoff = null
    }, 20000)
    prepareIllustratedPageTurn(target.textId, target.number, 'next')
    router.push(sceneHref(target), { scroll: false })
  }
  const handleBrowserQueueEnd = useCallback(() => queueEndRef.current('browser'), [])
  const handleNativeChapterEnd = useCallback(() => queueEndRef.current('librivox'), [])

  // v06.x — 따라읽기(shadow): 같은 페이지에서 문장 듣기 → 따라 말하기 연속 루프
  const shadow = useShadowSession(sentenceItems, tts.state.selectedVoiceURI)
  const isShadow = currentMode === 'shadow'

  // 따라읽기 진입 시 듣기 player 정리(speechSynthesis 자원 충돌 차단) · 이탈 시 세션 종료
  useEffect(() => {
    if (isShadow) {
      tts.stop()
      setAudioVisible(false)
    } else {
      shadow.controls.stop()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isShadow])

  // Shadow cleanup also cancels browser speech on entry. Resume only after that effect.
  useEffect(() => {
    const handoff = illustratedPlaybackHandoff
    if (!handoff || handoff.target.textId !== ctx.textId || handoff.target.number !== sceneNumber) return
    illustratedPlaybackHandoff = null
    if (handoff.source === 'librivox' && chapterAudio) {
      setAudioSource('librivox')
      setAutoPlayNativeAt(handoff.target)
    } else {
      setAudioSource('browser')
      playFromMode('all', sentenceItems, 0, handleBrowserQueueEnd)
    }
  }, [ctx.textId, sceneNumber, chapterAudio, sentenceItems, playFromMode, handleBrowserQueueEnd])

  // Sentence playback — controller playFromMode 호출
  const handleSentencePlay = useCallback(
    (sentenceId: number) => {
      const idx = sentenceItems.findIndex((s) => s.sentenceIdx === sentenceId)
      if (idx < 0) return
      // 문장 클릭 = 그 문장 1개만 듣기 — 브라우저 TTS 로 전환 (비저장: 사용자의 LibriVox 선호는 유지)
      setAudioSource('browser')
      // 같은 문장 재생 중이면 pause toggle
      if (tts.state.currentSentenceIdx === sentenceId && tts.state.state === 'playing') {
        tts.pause()
        return
      }
      // 'sentence' 모드 — 클릭한 문장만 재생 후 정지 (현재 모드 무시 → "해당 문장 듣기")
      tts.playFromMode('sentence', sentenceItems, idx)
      setAudioVisible(true)
    },
    [sentenceItems, tts]
  )

  // ReadingUniverse 표시용 — 현재 재생 문장 (브라우저 TTS 만 정확히 추적).
  //   LibriVox 는 챕터 단일 스트림이라 문장 타임스탬프가 없어 정확한 매핑 불가 →
  //   부정확한 추정 하이라이트는 표시하지 않음 (원어민 성우 선택 시 하이라이트 없음).
  const playingSentenceId = isShadow
    ? shadow.state.sentenceIdx
    : effectiveSource === 'librivox'
      ? null
      : tts.state.currentSentenceIdx

  // SpellForge 모드용 — 스크립트 내 모든 학습 단어 수집
  const spellforgeWords: SpellForgeWord[] = useMemo(() => {
    const collected: SpellForgeWord[] = []
    for (const p of paragraphs) {
      for (const s of p.sentences) {
        for (const part of s.parts) {
          if (part.word) collected.push(part.word as SpellForgeWord)
        }
      }
    }
    return collected
  }, [paragraphs])

  // Audio handler — close only (나머지 player 내부에서 controller 직접 호출)
  const handleAudioClose = () => {
    setAudioVisible(false)
    tts.stop()
  }

  // Bookmark — texts.is_bookmarked 에 저장한다(useTextBookmark.toggle).
  //   로컬 state 만 뒤집던 시절엔 새로고침 한 번에 사라졌는데, 인사이트 패널은
  //   "B 키로 추가할 수 있어요" 라고 가르치고 있었다(B2). 허브(useTexts)는 이미
  //   같은 컬럼을 읽어 카드에 별을 그린다 — 읽는 쪽만 있고 쓰는 쪽이 없었다.

  // Pagination via keyboard
  const goToPage = useCallback(
    (page: number) => {
      if (page < 1 || page > text.totalPages) return
      const params = new URLSearchParams(searchParams.toString())
      params.set('page', String(page))
      router.push(`/text/${text.id}?${params.toString()}`)
      window.scrollTo({ top: 0, behavior: 'smooth' })
    },
    [router, searchParams, text.id, text.totalPages]
  )

  // Keyboard shortcuts
  useKeyboardShortcuts({
    onArrowLeft: () => illustratedPage ? navigateScene('previous') : goToPage(currentPage - 1),
    onArrowRight: () => illustratedPage ? navigateScene('next') : goToPage(currentPage + 1),
    onSpace: () => {
      // LibriVox 활성 시 Space 는 브라우저 TTS 를 가로채지 않음 (player 의 재생 버튼 사용)
      if (effectiveSource === 'librivox') return
      if (tts.state.state === 'playing') tts.pause()
      else if (tts.state.state === 'paused') tts.resume()
      else if (sentenceItems.length > 0) {
        tts.playFromMode(tts.state.mode, sentenceItems, 0, illustratedPage ? handleBrowserQueueEnd : undefined)
        setAudioVisible(true)
      }
    },
    onBookmark: handleBookmarkToggle,
    onInsight: () => setIsInsightOpen((o) => !o),
    onFocusMode: toggleFocus,
    onEscape: () => {
      if (isFullscreen && !isInsightOpen && !recallWord && !supportToken && !lookupSurface) exitFullscreen()
      setIsInsightOpen(false)
      handleRecallClose()
      handleSupportClose()
      handleLookupClose('escape')
    },
  })


  // 인사이트 패널의 북마크 목록 — 저장된 값에서 만든다(목업 인용문 2개를 지웠다).
  //   북마크 단위는 "이 글/챕터" 다(texts.is_bookmarked). 문장 단위 북마크를 담을 곳이
  //   아직 없으므로 없는 것을 있는 것처럼 그리지 않는다.
  const bookmarks = useMemo(
    () =>
      isBookmarked
        ? [
            {
              id: text.id,
              text: chapterMeta?.label ?? text.title,
              page: currentPage,
              addedAt: '이 글',
            },
          ]
        : [],
    [isBookmarked, text.id, text.title, chapterMeta, currentPage],
  )

  // SpellForge 모드 — 워크스페이스 레이아웃 우회, 전용 화면 단독 렌더
  // 개인 글 제목 · 단어 · 철자 평가는 이 글을 읽은 주인(ctx.ownerId)의 것 — 같은 사람으로 긍정 확인될 때만(/spellforge/play 와 같은 경계).
  //   주인을 모르면(문맥 없음) null 주인으로 경계를 걸어 로그인한 브라우저에는 그리지 않는다 — 개인 자료를 추측으로 열지 않는다.
  if (currentMode === 'spellforge') {
    const owner = ctx?.ownerId ?? null
    return (
      <GameViewerGate viewerId={owner} reopenHref={`/text/${text.id}?mode=spellforge`}>
        <SpellForge
          textId={text.id}
          textTitle={text.title}
          words={spellforgeWords}
          backHref={`/text/${text.id}?mode=read`}
          viewerId={owner}
        />
      </GameViewerGate>
    )
  }

  // 단어 모드 (직접 스크립트) — 워크스페이스 내 추출 뷰. 추출 → 내 단어장(WordVault) 저장.
  // (라이브러리 책의 '단어' 는 /my/books/<bookId> 로 이동하므로 여기 도달하지 않음)
  if (currentMode === 'words' && !ctx?.libraryBookId) {
    return (
      <div className="min-h-screen bg-[var(--reading-bg)]">
        <div className="mx-auto max-w-2xl px-5 py-8 md:px-8">
          <div className="mb-5 flex items-center justify-between">
            <Link
              href={`/text/${text.id}?mode=read`}
              className="inline-flex items-center gap-1 font-display text-[13px] font-[600] text-[var(--t2)] transition-colors hover:text-[var(--p)]"
            >
              <ArrowLeft size={14} aria-hidden /> 본문으로
            </Link>
            <Link
              href="/wordvault"
              className="inline-flex items-center gap-1 font-display text-[13px] font-[600] text-[var(--p)] hover:underline"
            >
              내 단어장 <ArrowRight size={14} aria-hidden />
            </Link>
          </div>
          <h1 className="font-english text-[22px] font-[600] leading-tight text-[var(--t1)]">
            {text.title}
          </h1>
          <p className="mt-1.5 font-body text-[13px] leading-relaxed text-[var(--t2)]">
            이 스크립트의 단어를 AI로 추출해 내 단어장에 담아보세요.
          </p>
          <ExtractionPanel text={scriptContent} textId={text.id} ownerId={ctx.ownerId ?? null} defaultStrategy="text" />
        </div>
      </div>
    )
  }

  const universe = (
    <ReadingUniverse
      paragraphs={readingParagraphs}
      illustrations={illustratedPage ? null : ctx.illustrations}
      sceneMotionOff={sceneMotionOff}
      showDropCap={!illustratedPage}
      compactPage={Boolean(illustratedPage)}
      hideWordPicker={Boolean(illustratedPage)}
      isFocusMode={isFocusMode}
      onWordHover={handleWordHover}
      onSentencePlay={isShadow ? shadow.controls.jumpTo : handleSentencePlay}
      playingSentenceId={playingSentenceId}
      chapterMeta={illustratedPage && chapterMeta ? { label: chapterMeta.label } : chapterMeta}
      articleSourceHref={ctx?.articleSourceHref ?? null}
      anchorSentenceId={illustratedPage
        ? visibleIllustrationClue ? illustratedPage.clueSentenceId : null
        : visibleChapterAnchor?.sentenceId ?? anchorSentenceId}
      anchorAutoMove={!illustratedPage && !visibleChapterAnchor && anchorAutoMove}
      onAnchorMoved={onAnchorMoved}
      onSupportTap={handleSupportTap}
      onWordLookup={handleWordLookup}
      lookupScope={ctx.textId ?? ''}
    />
  )

  return (
    <div
      ref={sourceReaderRef}
      role={isViewportFullscreen ? 'dialog' : undefined}
      aria-modal={isViewportFullscreen ? true : undefined}
      aria-label={isViewportFullscreen ? '본문 전체 화면' : undefined}
      data-reader-workspace
      data-reader-fullscreen={isFullscreen ? '' : undefined}
      className={isFullscreen
        ? 'fixed inset-0 z-[65] flex min-w-0 flex-col overflow-hidden bg-[var(--reading-bg)] [--sidebar-w:0px] [--tabbar-h:0px]'
        : 'min-h-screen bg-[var(--reading-bg)]'}
    >
      <div className={isFullscreen ? illustratedPage ? 'flex min-h-0 flex-1 flex-col overflow-hidden' : 'min-h-0 flex-1 overflow-y-auto overscroll-y-contain scroll-pt-32' : 'contents'}>
        <UnifiedHeader
          text={text}
          book={ctx?.book ?? null}
          chapters={ctx?.chapters ?? []}
          currentChapterIdx={ctx?.chapterIdx ?? null}
          currentTextId={text.id}
          currentChapterStatus={(ctx?.currentChapterStatus ?? 'not_started') as ChapterDisplayStatus}
          bookWordSetStats={ctx?.bookWordSetStats ?? null}
          isBookmarked={isBookmarked}
          onToggleBookmark={handleBookmarkToggle}
          onToggleInsight={() => setIsInsightOpen((o) => !o)}
          onToggleFocus={toggleFocus}
          isFocusMode={isFocusMode}
          fullscreen={isFullscreen || readingMode ? { active: isFullscreen, toggle: toggleFullscreen } : undefined}
          currentMode={currentMode}
          illustratedPageNumber={illustratedPage?.number}
          modeStatus={MODE_STATUS}
          wordsHref={wordsHref}
          flashcardHref={flashcardHref}
          quizHref={quizHref}
          wordblitzHref={wordblitzHref}
          arcadeHref={arcadeHref}
        />
        {illustrationChapterTextId && readingMode && !illustratedPage && (
          <IllustratedBookNav textId={illustrationChapterTextId} pages={ctx.illustratedPages ?? []}
            currentPage={illustratedPage} mode={readingMode} onSelect={() => setChapterAnchor(null)} />
        )}
        {bookmark.state === 'unavailable' && !(isFullscreen && illustratedPage) && (
          <p role="status" className="mx-auto m-0 max-w-3xl break-keep px-4 pt-2 font-body text-[12.5px] text-[var(--t2)]" data-testid="bookmark-unavailable">
            북마크 상태를 불러오지 못했어요. 표시된 별이 저장된 값과 다를 수 있어요.
          </p>
        )}

        {isShadow && (
          <ShadowReadAlong
            sentences={sentenceItems}
            state={shadow.state}
            controls={shadow.controls}
            onExit={() => router.push(`/text/${text.id}?mode=read`)}
            echoHref={`/text/${text.id}/echo`}
          />
        )}

        {/* xl(≥1280) — 읽기 판 + 비모달 낱말 레일. 전체 화면·그 아래 폭에선 레일이 숨고 기존 팝오버만. */}
        <div className="xl:flex xl:items-start xl:justify-center xl:gap-6">
        <div className="min-w-0 xl:flex-1">
        {illustratedPage ? (
          <IllustratedBookSpread
            textId={ctx.textId}
            page={illustratedPage}
            fullscreen={isFullscreen}
            sceneMotionOff={sceneMotionOff}
          >
            {universe}
          </IllustratedBookSpread>
        ) : (
          universe
        )}
        </div>
        {!isFullscreen && <WordRail selectedWord={railWord} groups={railGroups} onJumpToWord={handleRailJump} />}
        </div>

        {/* R0 — 이 기사의 발췌 연습: 있음 → 링크 · 없음 → 없음 · 조회 실패 → 안내 + 연습 페이지 링크(T-0204) */}
        {!(isFullscreen && illustratedPage) && <ArticlePracticeEntry practice={ctx?.articlePractice} />}

        {/* LCP 소싱 기사형 — 출처 표시 의무(리더 /library/scripts 와 같은 블록) */}
        {ctx?.articleAttribution && (
          <div className="mx-auto max-w-[680px] px-6 pb-8 md:px-8">
            <ArticleAttributionBlock attribution={ctx.articleAttribution} />
          </div>
        )}

        {/* Chapter bottom nav — 책 chapter context 만 (사용자 직접 입력 텍스트는 Pagination) */}
        {!illustratedPage && ctx?.libraryBookId && ctx.chapterIdx != null && ctx.chapters.length > 1 && (
          <div
            className={`mx-auto max-w-[680px] px-6 pb-10 md:px-8 ${
              isFocusMode ? 'opacity-30' : 'opacity-100'
            } transition-opacity duration-[var(--dur-slower)]`}
          >
            <ChapterBottomNav chapters={ctx.chapters} currentChapterIdx={ctx.chapterIdx} />
          </div>
        )}

        {/* Pagination — 사용자 직접 입력 텍스트의 다중 page 일 때만 */}
        {!ctx?.libraryBookId && text.totalPages > 1 && (
          <div className="mx-auto max-w-[680px] px-6 pb-10 md:px-8">
            <Pagination textId={text.id} currentPage={currentPage} totalPages={text.totalPages} />
          </div>
        )}

        {/* Chapter Footer — 실 단어 수 + 격려 (Empathetic Feedback + Implicit Progress) */}
        {!illustratedPage && <footer
          className={`mx-auto max-w-[680px] px-6 pb-16 pt-8 text-center md:px-8 ${
            isFocusMode ? 'opacity-30' : 'opacity-100'
          } transition-opacity duration-[var(--dur-slower)]`}
        >
          <span className="mx-auto mb-4 block h-px w-10 bg-[var(--bd)]" aria-hidden="true" />
          {wordsOnPage > 0 && (
            <p className="font-body text-[12.5px] text-[var(--t2)]">
              이 chapter 에서{' '}
              <strong className="font-display font-[700] text-[var(--t1)]">{wordsOnPage}</strong>개의
              학습 단어를 만났어요
            </p>
          )}
          <p className="mt-1.5 font-body text-[12px] italic tracking-[0.01em] text-[var(--t2)]">
            오늘도 좋은 페이스예요 · 잠깐 쉬어도 좋아요
          </p>
        </footer>}
        {illustratedPage && !isFullscreen && <div aria-hidden className="h-[var(--illustrated-player-height,100px)]" />}
      </div>


      {/* Floating Components */}
      <RecallCard
        word={recallWord}
        anchorRect={recallAnchor}
        onClose={handleRecallClose}
        illustrationUrl={recallIllustration}
      />

      <SupportGloss
        support={supportToken}
        anchorRect={supportAnchor}
        onClose={handleSupportClose}
      />

      {lookupSurface && lookupAnchor && !lookupStale && (
        <WordLookupPopover
            desktopLearner
          surface={lookupSurface}
          anchorRect={lookupAnchor}
          onClose={handleLookupClose}
          nonmodalFocus={lookupKeyboardScope !== null}
        />
      )}

      {/* 따라읽기 중엔 듣기 player 숨김 — speechSynthesis 자원 충돌 차단 */}
      {!isShadow && (
        <FloatingAudioPlayer
          key={ctx.textId}
          isVisible={audioVisible || Boolean(illustratedPage)}
          docked={isFullscreen}
          dismissible={!illustratedPage}
          sentences={sentenceItems}
          onClose={handleAudioClose}
          chapterAudio={chapterAudio}
          source={effectiveSource}
          onSourceChange={handleSourceChange}
          onBrowserQueueEnd={illustratedPage ? handleBrowserQueueEnd : undefined}
          onChapterAudioEnd={illustratedPage ? handleNativeChapterEnd : undefined}
          autoPlayChapter={autoPlayNativeAt?.textId === ctx.textId && autoPlayNativeAt?.number === sceneNumber}
          navigation={illustratedPage && illustrationChapterTextId && readingMode ? (
            <IllustratedBookPlayerNav chapters={chapterChoices} chapterIdx={ctx.chapterIdx}
              position={sceneNav.position} count={ctx.illustratedPages?.length ?? 0}
              previous={sceneNav.previous ? sceneHref(sceneNav.previous) : undefined}
              next={sceneNav.next ? sceneHref(sceneNav.next) : undefined}
              pages={ctx.illustratedPages} currentPage={illustratedPage.number}
              onPage={number => queueSceneTarget({ textId: ctx.textId, number }, number < illustratedPage.number ? 'previous' : 'next')}
              onScene={navigateScene} onChapter={textId => {
                if (!textId || textId === ctx.textId) return
                const chapter = chapterChoices.find(item => item.textId === textId)
                queueSceneTarget({ textId, number: undefined }, chapter && ctx.chapterIdx != null && chapter.chapterIdx < ctx.chapterIdx ? 'previous' : 'next')
              }} />
          ) : undefined}
        />
      )}

      {!illustratedPage && <FloatingSparkle
        message={recommendation.label}
        ctaLabel="시작하기"
        ctaHref={recommendationHref}
      />}

      <InsightPanel
        isOpen={isInsightOpen}
        onClose={() => setIsInsightOpen(false)}
        bookmarks={bookmarks}
        memoryStats={null}
        memoryHref={wordsHref}
        libraryBookId={ctx?.libraryBookId ?? null}
        chapterIdx={ctx?.chapterIdx ?? null}
        sourceContext={chapterSourceContext}
        sourceSentenceAction={sourceSentenceAction}
      />

      {!(isFullscreen && illustratedPage) && <KeyboardHints />}
    </div>
  )
}
