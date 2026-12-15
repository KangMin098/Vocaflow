// apps/web/src/components/workspace/ReadingUniverse.tsx

'use client'

import type { Word } from '@/types/library'
import type { SupportToken } from '@/lib/workspace/support'
import type { ChapterMarker } from '@/lib/reader/chapter-marker'
import { Pause, Play } from 'lucide-react'
import { Fragment, useEffect, useMemo, useRef, useState } from 'react'

import { ZoomableImage } from '@/components/ui/ZoomableImage'
import { publicSourceHref } from '@/lib/reader/public-source-href'
import { scrollReaderSentence } from '@/lib/reader/scroll-sentence'
import { motionForArtwork, validMotionSpec, type ReaderIllustration } from '@/lib/reader/scene-motion'
import { MotionIllustrationFrame } from '@/components/library/reader/MotionIllustrationFrame'

import { LOOKUP_TOKEN_SOURCE, ReaderWordPicker, collectLookupSurfaces } from './ReaderWordPicker'

interface SentencePart {
  text: string
  word?: Word
  support?: SupportToken
}

interface SentenceData {
  id: number
  parts: SentencePart[]
}

interface ParagraphData {
  id: number
  sentences: SentenceData[]
  /** 장 표식 문단(첫 문단만) — 문장은 비어 있고, 출처 URL 은 장 머리 링크로 보인다 */
  chapterMarker?: ChapterMarker
}

/** 원문 출처 링크 — 새 탭 · 바깥 사이트라 opener 차단. 이름은 도메인으로(어디로 가는지 말한다). */
function SourceLink({ href }: { href: string }) {
  let host = href
  try {
    host = new URL(href).hostname.replace(/^www\./, '')
  } catch {
    /* 형식은 parseChapterMarker 가 이미 확인했다 */
  }
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`원문 출처 ${host} — 새 탭에서 열림`}
      className="inline-flex min-h-11 shrink-0 items-center gap-1 break-keep rounded-[var(--r-md)] px-1 font-body text-[11.5px] text-[var(--t2)] underline decoration-[var(--bd)] underline-offset-4 transition-colors hover:text-[var(--p)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--p)]"
    >
      원문 출처 · {host} ↗
    </a>
  )
}

interface ChapterMeta {
  label: string
  /** 읽기 추정 분 (없으면 숨김) */
  readingMinutes?: number
  /** chapter 진행률 0~100 (없으면 숨김) */
  progressPercent?: number
}

interface ReadingUniverseProps {
  paragraphs: ParagraphData[]
  /** v06.53 — 그림책 페이지별 삽화 (StoryWeaver 등). idx = 문단 인덱스, 해당 문단 위에 렌더. */
  illustrations?: ReaderIllustration[] | null
  sceneMotionOff?: boolean
  isFocusMode: boolean
  /** illustrationUrl — 그림책 단어면 그 페이지 삽화 url (Dual Coding 시각 단서) */
  onWordHover: (word: Word, anchorRect: DOMRect, illustrationUrl?: string) => void
  onSentencePlay: (sentenceId: number) => void
  playingSentenceId: number | null
  chapterMeta?: ChapterMeta
  /** 읽기-중 이해 지원 토큰 탭 — RecallCard 와 분리된 수동 gloss */
  onSupportTap?: (support: SupportToken, anchorRect: DOMRect) => void
  /**
   * 학습 대상·노이즈가 아닌 평범한 단어 클릭 — 사전 lookup (WordLookupPopover).
   * 본문 직접 누름은 예전처럼 두 인자. 키보드 낱말 고르기(T-0331)는 셋째 인자로 누른 단추(초점 복귀 대상)를 준다.
   */
  onWordLookup?: (surface: string, anchorRect: DOMRect, opener?: HTMLElement) => void
  /** T-0331 — 지금 자료의 범위(부모가 아는 글 id 등). 문단 내용과 합쳐 범위가 바뀌면 낱말 고르기 상태를 버린다 */
  lookupScope?: string
  /** 지원 토큰 표시 여부 (레벨 적응형 — 기본 표시) */
  showSupport?: boolean
  /** A printed leaf can start mid-sentence. */
  showDropCap?: boolean
  compactPage?: boolean
  /** Keep the keyboard picker reachable without adding chrome to the prose. */
  wordPickerOnFocus?: boolean
  /** Printed pages use direct keyboard word selection in the prose. */
  hideWordPicker?: boolean
  /** 기사 글의 공개 원문 주소 — 장 표식 출처가 있으면 그쪽이 우선(중복 표시 없음) */
  articleSourceHref?: string | null
  /**
   * T-0209 — ScriptQuiz 복기에서 「글에서 이 문장 보기」 로 온 근거 문장 id(opt-in). 그 문장만 조용히 강조하고 한 번만 가운데로 옮겨
   * 초점을 준다(스크롤 없이 초점 · 순간 이동). 없으면 예전과 같은 마크업 · 동작이다. TTS · 낱말 · 선택 핸들러는 그대로.
   */
  anchorSentenceId?: number | null
  /** 근거 문장으로 스크롤 · 초점을 옮겨도 되는가(기본 true). 부모가 이미 옮겼다고 기록했으면 false — 다시 마운트돼도 반복하지 않는다 */
  anchorAutoMove?: boolean
  /** 근거 문장으로 옮긴 직후 한 번(부모가 「옮김」 을 기억한다) */
  onAnchorMoved?: () => void
}

// 평범한 단어(학습 대상·노이즈 아님)를 data-lookup 스팬으로 토큰화.
// 비단어(공백·구두점)는 문자열 그대로 — span 남발 회피 (ChapterContent.renderTokens 정책).
// 클릭은 컨테이너 위임 핸들러가 처리.
function renderLookupTokens(text: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = []
  const regex = new RegExp(LOOKUP_TOKEN_SOURCE, 'g')
  let m: RegExpExecArray | null
  let key = 0
  while ((m = regex.exec(text)) !== null) {
    const word = m[1]
    if (word) {
      nodes.push(
        <span
          key={key++}
          data-lookup={word}
          className="cursor-pointer rounded-[2px] transition-colors duration-[var(--dur-fast)] hover:bg-[color-mix(in_srgb,var(--p)_8%,transparent)]"
        >
          {word}
        </span>,
      )
    } else {
      nodes.push(m[2])
      key++
    }
  }
  return nodes
}

export function ReadingUniverse({
  paragraphs,
  illustrations,
  sceneMotionOff = false,
  showDropCap = true,
  compactPage = false,
  wordPickerOnFocus = false,
  hideWordPicker = false,
  isFocusMode,
  onWordHover,
  onSentencePlay,
  playingSentenceId,
  chapterMeta,
  onSupportTap,
  onWordLookup,
  showSupport = true,
  articleSourceHref = null,
  anchorSentenceId = null,
  anchorAutoMove = true,
  onAnchorMoved,
  lookupScope = '',
}: ReadingUniverseProps) {
  const hoverTimerRef = useRef<NodeJS.Timeout | null>(null)
  const [activeWordId, setActiveWordId] = useState<string | null>(null)

  // 재생 중 문장 자동 추적 — 화면 밖으로 벗어나면 부드럽게 중앙으로 스크롤.
  // (브라우저 TTS·LibriVox 공통 — playingSentenceId 변화 시)
  const playingRef = useRef<HTMLSpanElement | null>(null)
  useEffect(() => {
    if (playingSentenceId == null) return
    const el = playingRef.current
    if (!el) return
    const reduce = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
    scrollReaderSentence(el, reduce ? 'auto' : 'smooth', true)
  }, [playingSentenceId])

  // T-0209 — 근거 문장으로 한 번만(같은 id 재렌더에서는 다시 옮기지 않는다)
  const anchorRef = useRef<HTMLSpanElement | null>(null)
  const anchorMovedFor = useRef<number | null>(null)
  useEffect(() => {
    if (anchorSentenceId == null || !anchorAutoMove || anchorMovedFor.current === anchorSentenceId) return
    const el = anchorRef.current
    if (!el) return
    anchorMovedFor.current = anchorSentenceId
    scrollReaderSentence(el)
    el.focus({ preventScroll: true })
    onAnchorMoved?.()
    // 콜백 정체가 바뀌어도 다시 옮기지 않는다 — id · 허용 여부만 본다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [anchorSentenceId, anchorAutoMove])

  const handleWordEnter = (
    word: Word,
    e: React.MouseEvent<HTMLSpanElement>,
    illustrationUrl?: string,
  ) => {
    if (hoverTimerRef.current) clearTimeout(hoverTimerRef.current)
    const rect = e.currentTarget.getBoundingClientRect()
    hoverTimerRef.current = setTimeout(() => {
      setActiveWordId(word.id)
      onWordHover(word, rect, illustrationUrl)
    }, 250)
  }

  // T-0451 — 키보드로 학습 단어 카드를 연다(Enter · Space). 명시적인 누름이라 마우스 머무름의 250ms 지연 없이 바로 연다.
  //   마우스 경로(hover · click · 지연)는 그대로다. 지원 토큰과 같은 방식(role=button · tabIndex 0)으로 학습 단어마다 Tab 자리 하나.
  const openWordNow = (word: Word, el: HTMLElement, illustrationUrl?: string) => {
    if (hoverTimerRef.current) clearTimeout(hoverTimerRef.current)
    setActiveWordId(word.id)
    onWordHover(word, el.getBoundingClientRect(), illustrationUrl)
  }

  const handleWordLeave = () => {
    if (hoverTimerRef.current) clearTimeout(hoverTimerRef.current)
  }

  // 평범한 단어 클릭 위임 — data-lookup 스팬 1개당 핸들러 대신 컨테이너 1개 (ChapterContent 패턴).
  // 학습 단어(data-word)·노이즈(data-support)는 자체 핸들러가 처리하므로 여기선 무시됨.
  const handleLookupClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!onWordLookup) return
    const el = (e.target as HTMLElement).closest('[data-lookup]') as HTMLElement | null
    if (!el) return
    const surface = el.getAttribute('data-lookup')
    if (surface) onWordLookup(surface, el.getBoundingClientRect())
  }

  // T-0331 — 키보드 낱말 고르기. 범위 = 부모 범위 + 지금 그린 문단 내용. 범위가 바뀌면 key 로 고르기 상태를 같은 렌더에서 버리고,
  // 예전 범위의 단추가 늦게 불려도(남은 핸들러) 새 자료로 조회하지 않는다. 언마운트 뒤에도 무동작.
  const lookupSurfaces = useMemo(() => collectLookupSurfaces(paragraphs), [paragraphs])
  const scopeKey = useMemo(
    () =>
      JSON.stringify([
        lookupScope,
        paragraphs.map((p) => (p.chapterMarker ? null : p.sentences.map((s) => s.parts.map((part) => part.text)))),
      ]),
    [lookupScope, paragraphs],
  )
  const scopeRef = useRef(scopeKey)
  scopeRef.current = scopeKey
  const aliveRef = useRef(true)
  useEffect(() => {
    aliveRef.current = true
    return () => {
      aliveRef.current = false
    }
  }, [])
  const pickerLookup = (surface: string, rect: DOMRect, opener: HTMLElement) => {
    if (!aliveRef.current || scopeRef.current !== scopeKey || !opener.isConnected) return
    onWordLookup?.(surface, rect, opener)
  }

  // v06.53 — 그림책 삽화 idx→url 맵 (해당 문단 위에 렌더). StoryWeaver 등.
  const illusByIdx = new Map<number, Omit<ReaderIllustration, 'idx'>>()
  for (const it of illustrations ?? []) {
    if (it && typeof it.idx === 'number' && typeof it.url === 'string') {
      const motion = it.motion === undefined ? motionForArtwork(it.url) : validMotionSpec(it.motion) ? it.motion : undefined
      illusByIdx.set(it.idx, { url: it.url, ...(it.alt ? { alt: it.alt } : {}), ...(motion ? { motion } : {}) })
    }
  }

  // 첫 paragraph 에만 drop-cap 적용 — `first-of-type` 가 아닌 명시적 인덱스 (TOC strip 회귀 회피)
  // 첫 문단이 장 표식(문장 없음)이면 그다음 실제 문단이 첫 문단이다.
  const firstTextIdx = paragraphs.findIndex((p) => p.sentences.length > 0)
  // 장 표식에서 분리한 원문 출처(원본 본문 · DB 는 그대로 — lib/reader/chapter-marker)
  // 장 표식 출처가 없으면 기사 원문 주소(공개 http(s) 만 — 한 번 더 확인)
  const sourceHref =
    paragraphs[0]?.chapterMarker?.sourceHref ?? publicSourceHref(articleSourceHref)
  const wordPicker = !hideWordPicker && onWordLookup && lookupSurfaces.length > 0
    ? <ReaderWordPicker key={scopeKey} surfaces={lookupSurfaces} onLookup={pickerLookup} />
    : null
  return (
    <article className={compactPage ? `relative mx-auto w-full max-w-[680px] px-6 pb-6 lg:px-8 ${wordPickerOnFocus ? 'pt-5' : 'pt-0'}` : 'relative mx-auto max-w-[680px] px-6 py-4 md:px-8 md:py-6'}>
      {/* Chapter Meta — kicker line */}
      {chapterMeta && !compactPage && (
        <header
          className={`mb-10 flex items-center gap-3 transition-opacity duration-[var(--dur-slower)] ${
            isFocusMode ? 'opacity-30' : 'opacity-100'
          } `}
        >
          <span className="font-display text-[11px] font-[600] tracking-[0.04em] text-[var(--t2)]">
            {chapterMeta.label}
          </span>
          <span className="h-px flex-1 bg-gradient-to-r from-[var(--bd)] via-[var(--bd)] to-transparent" />
          {typeof chapterMeta.readingMinutes === 'number' && chapterMeta.readingMinutes > 0 && (
            <span className="font-body text-[11.5px] italic text-[var(--t2)]">
              약 {chapterMeta.readingMinutes}분 읽기
            </span>
          )}
          {sourceHref && <SourceLink href={sourceHref} />}
        </header>
      )}
      {/* 장 머리가 없는 화면에서도 출처는 남긴다 */}
      {!chapterMeta && !compactPage && sourceHref && (
        <p className="mb-6 text-right">
          <SourceLink href={sourceHref} />
        </p>
      )}

      {wordPickerOnFocus && wordPicker
        ? <div className="sr-only focus-within:not-sr-only">{wordPicker}</div>
        : wordPicker}

      {/* Reading Text */}
      {/* eslint-disable-next-line jsx-a11y/no-static-element-interactions, jsx-a11y/click-events-have-key-events */}
      <div
        className="reading-prose font-english text-[var(--reading-text)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--p)]"
        tabIndex={hideWordPicker && onWordLookup ? 0 : undefined}
        data-keyboard-words={hideWordPicker || undefined}
        aria-label={hideWordPicker ? '본문 — Enter로 낱말 선택, 좌우 화살표로 이동, Enter로 뜻 보기' : undefined}
        onKeyDown={hideWordPicker && onWordLookup ? event => {
          if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
          const words = Array.from(event.currentTarget.querySelectorAll<HTMLElement>('[data-lookup]'))
          const target = event.target as HTMLElement
          const position = words.indexOf(target)
          if ((event.key === 'Enter' || event.key === ' ') && position >= 0) {
            event.preventDefault(); event.stopPropagation()
            onWordLookup(target.dataset.lookup!, target.getBoundingClientRect(), target)
          } else if (event.key === 'Enter' || event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
            event.preventDefault(); event.stopPropagation()
            const next = words[Math.max(0, Math.min(words.length - 1, position + (event.key === 'ArrowLeft' ? -1 : 1)))]
            if (next) { next.tabIndex = -1; next.focus({ preventScroll: true }); next.scrollIntoView({ block: 'nearest' }) }
          }
        } : undefined}
        onClick={onWordLookup ? handleLookupClick : undefined}
        style={{
          fontSize: 'var(--reader-font-size)',
          lineHeight: 'var(--reader-line-height)',
          letterSpacing: '0.003em',
          fontFeatureSettings: '"liga" 1, "kern" 1, "onum" 1',
          textRendering: 'optimizeLegibility',
          transition: 'font-size 200ms, line-height 200ms',
        }}
      >
        {paragraphs.map((p, pIdx) => {
          const illus = illusByIdx.get(pIdx)
          const illustration = illus && <ZoomableImage src={illus.url} alt={illus.alt ?? ''} className="mx-auto block h-auto w-full max-w-[560px] object-contain" />
          return (
          <Fragment key={p.id}>
          {illus && (
            <figure
              className={`mb-5 overflow-hidden rounded-[var(--r-lg)] border border-[var(--bd)] bg-[var(--bg2)] shadow-[var(--sh-sm)] transition-opacity duration-[var(--dur-slower)] ${
                isFocusMode ? 'opacity-40' : 'opacity-100'
              }`}
            >
              {illus.motion ? <MotionIllustrationFrame spec={illus.motion} motionOff={sceneMotionOff}>{illustration}</MotionIllustrationFrame> : illustration}
            </figure>
          )}
          <p
            // 장 표식 문단은 문장이 비어 있다(출처는 위 장 머리 링크) — 자리만 남기고 그리지 않는다(문단 번호 유지)
            hidden={Boolean(p.chapterMarker)}
            className={`group/paragraph relative mb-4 whitespace-pre-line md:mb-5 ${
              showDropCap && pIdx === firstTextIdx
                ? '[&::first-letter]:float-left [&::first-letter]:mr-2.5 [&::first-letter]:mt-1.5 [&::first-letter]:font-english [&::first-letter]:text-[3.2em] [&::first-letter]:font-[700] [&::first-letter]:leading-[0.9] [&::first-letter]:text-[var(--p)]'
                : ''
            } `}
          >
            {p.sentences.map((s, sIdx) => {
              const isPlaying = playingSentenceId === s.id
              const isAnchor = anchorSentenceId != null && anchorSentenceId === s.id
              return (
                <span
                  key={s.id}
                  // 재생 중 문장이 곧 근거 문장일 수 있다 — 두 ref 모두에 같은 요소를 건다(재생 추적 · 근거 이동 둘 다 · Codex P2)
                  ref={
                    isPlaying || isAnchor
                      ? (el: HTMLSpanElement | null) => {
                          if (isPlaying) playingRef.current = el
                          if (isAnchor) anchorRef.current = el
                        }
                      : undefined
                  }
                  className={`group/sentence relative inline rounded-[5px] [-webkit-box-decoration-break:clone] [box-decoration-break:clone] transition-colors duration-[var(--dur-slow)] ease-[var(--ease)]${isAnchor ? ' outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)]' : ''}`}
                  style={
                    isPlaying ? { backgroundColor: 'rgba(99,102,241,0.14)' } : isAnchor ? { backgroundColor: 'var(--p-light)' } : undefined
                  }
                  {...(isAnchor ? { tabIndex: -1, 'data-evidence-anchor': '' } : {})}
                >
                  {/* Play affordance — 항상 보이는 4px 도트, hover/playing 시 풀 버튼으로 확장.
                      평소 도트는 가운데 원형 그라디언트로 그린다(2026-10-18) — 예전 클래스(변수 색 `--bd` 에 투명도 55 를 슬래시로 붙인 것)는 Tailwind 가 CSS 를 만들지 않아
                      투명했고(문장 사이 빈 틈), 그대로 color-mix 로 살리면 18px 원이 문장마다 찍혀 의도(4px 도트)보다 무겁다. */}
                  <button
                    type="button"
                    onClick={() => onSentencePlay(s.id)}
                    aria-label={`문장 ${s.id + 1} 듣기`}
                    aria-pressed={isPlaying}
                    // 보이는 점은 18px 로 두고 터치 영역만 44×44 로 넓힌다(before 가상 요소 · 본문 줄 흐름 유지)
                    className={`relative mr-1 inline-flex h-[18px] w-[18px] -translate-y-px items-center before:absolute before:-inset-[13px] before:content-[''] before:rounded-full justify-center rounded-full align-middle transition-all duration-[var(--dur-normal)] ease-[var(--ease)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)] focus-visible:ring-offset-1 focus-visible:ring-offset-[var(--reading-bg)] ${
                      isPlaying
                        ? 'animate-[playing-ring_1.6s_ease-in-out_infinite] bg-[var(--p)] text-white'
                        : 'bg-[radial-gradient(circle,color-mix(in_srgb,var(--t3)_75%,transparent)_2.5px,transparent_3.5px)] text-transparent hover:scale-110 hover:bg-[var(--p)] hover:text-white group-hover/sentence:bg-[color-mix(in_srgb,var(--t4)_85%,transparent)] group-hover/paragraph:bg-[color-mix(in_srgb,var(--t4)_55%,transparent)]'
                    } `}
                  >
                    {isPlaying ? (
                      <Pause size={9} fill="currentColor" strokeWidth={0} aria-hidden="true" />
                    ) : (
                      <Play size={9} fill="currentColor" strokeWidth={0} aria-hidden="true" />
                    )}
                  </button>

                  {/* Sentence content */}
                  {s.parts.map((part, partIdx) => {
                    // 읽기-중 이해 지원 토큰 — 저채도 점선, 탭 시 수동 gloss (학습 단어 아님)
                    if (part.support) {
                      if (!showSupport) return <span key={partIdx}>{part.text}</span>
                      const sup = part.support
                      return (
                        <span
                          key={partIdx}
                          data-support={sup.category}
                          role="button"
                          tabIndex={0}
                          aria-label={`${part.text} — 도움말 보기`}
                          className="cursor-help border-b border-dotted border-[color-mix(in_srgb,var(--t3)_55%,transparent)] text-[var(--t2)] underline-offset-[3px] transition-colors duration-[var(--dur-fast)] hover:border-[var(--t2)] hover:bg-[color-mix(in_srgb,var(--bg3)_60%,transparent)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--t3)]"
                          onClick={(e) => onSupportTap?.(sup, e.currentTarget.getBoundingClientRect())}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault()
                              onSupportTap?.(sup, (e.currentTarget as HTMLElement).getBoundingClientRect())
                            }
                          }}
                        >
                          {part.text}
                        </span>
                      )
                    }
                    if (!part.word) {
                      // 학습 대상·노이즈 아님 — 클릭 시 사전 lookup (data-lookup, 위임 핸들러 처리)
                      if (!onWordLookup) return <span key={partIdx}>{part.text}</span>
                      return <span key={partIdx}>{renderLookupTokens(part.text)}</span>
                    }
                    const word = part.word
                    const isActive = activeWordId === word.id

                    const statusClass = (() => {
                      if (isActive) {
                        return 'rounded-[var(--r-sm)] bg-[var(--p)] px-1 py-px font-[500] text-[var(--on-p)]'
                      }
                      // 형태 문법 F1 — 밑줄 두께 = 망각도(DecayUnderline 과 같은 값). 정지 상태, 모션 0.
                      // 예전 risk 의 `word-pulse` 4s 무한 반복은 끝나는 상태가 없는 모션이라 뺐다(DD-06).
                      switch (word.status) {
                        case 'stable':
                          return 'border-b border-solid border-[var(--memory-stable)]'
                        case 'shaky':
                          return 'border-b-2 border-solid border-[var(--memory-shaky)]'
                        case 'risk':
                          return 'border-b-[3px] border-solid border-[var(--memory-risk)]'
                        case 'new':
                          return 'border-b-2 border-dotted border-[var(--memory-new)]'
                        default:
                          return ''
                      }
                    })()

                    return (
                      <span
                        key={partIdx}
                        data-word={word.id}
                        data-memory={word.status ?? undefined}
                        role="button"
                        tabIndex={0}
                        aria-label={`${word.text} — 기억 카드 열기`}
                        className={`relative cursor-help transition-colors duration-[var(--dur-fast)] ${isActive ? '' : 'hover:bg-[color-mix(in_srgb,var(--p)_10%,transparent)]'} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)] ${statusClass} `}
                        onMouseEnter={(e) => handleWordEnter(word, e, illus?.url)}
                        onMouseLeave={handleWordLeave}
                        onClick={(e) => handleWordEnter(word, e, illus?.url)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault()
                            // 처리한 키는 문서 단축키(useKeyboardShortcuts · Space = 읽기 재생)로 올라가지 않게 한다(T-0451 F01).
                            //   그 훅은 defaultPrevented 를 보지 않고, 이 SPAN 은 BUTTON 이 아니라 같은 Space 가 TTS 도 켰다.
                            e.stopPropagation()
                            openWordNow(word, e.currentTarget, illus?.url)
                          }
                        }}
                      >
                        {word.text}
                      </span>
                    )
                  })}
                  {sIdx < p.sentences.length - 1 && ' '}
                </span>
              )
            })}
          </p>
          </Fragment>
          )
        })}
      </div>
    </article>
  )
}
