// apps/web/src/components/textfit/PublicFitClient.tsx
//
// 공개 지문 판정 입력면 — 로그인 없이 지문을 붙여넣으면 학년축 프로파일이 나온다.
//
// 왜 공개인가 (2026-08-16 진단): 10만 학습자로 가는 유일한 산술은 광고가 아니라
//   **교사 3,500명 × 학급 30명**(CAC 0)이다. 그런데 이 제품의 결정적 기능이 로그인 뒤에 있으면
//   교사는 가입 전에 가치를 볼 수 없고, 그 관문에서 채널이 끊긴다.
//   → 가장 강한 기능을 관문 **앞**에 둔다.
//
// 도착 화면 (2026-09-05): 빈 입력칸으로 시작하지 않는다. 서버가 예시 지문을 미리 분석해 넘기면
//   입력칸에 그 문장이 채워진 채 결과까지 떠 있다 — 클릭 0 으로 도구 전체가 작동하는 상태를 본다
//   (DESIGN_SYSTEM §🎯 I1·I2 · vocaflow-design §C-4 「빈 상태가 최고의 전시장」). 방문자가 입력칸을
//   건드리는 순간 예시는 사라지고 자기 지문으로 다시 계산된다.
//
// 개인정보: 입력 지문을 저장하지 않는다. 조회는 공개 어휘 테이블(shared_words·lexicon_clean)뿐이고
//   쓰기 경로가 없다. 그래서 로그인·동의 없이 열어도 남는 것이 없다.

'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { FileText, PencilLine, Printer, RotateCcw } from 'lucide-react'

import { ClassSheet, buildGloss } from '@/components/textfit/ClassSheet'
import { CurriculumPanel } from '@/components/textfit/CurriculumPanel'
import { PaintedPassage } from '@/components/textfit/PaintedPassage'
import { Worksheet, type WorksheetMode } from '@/components/textfit/Worksheet'
import { WorksheetControls } from '@/components/textfit/WorksheetControls'
import { LevelProfilePanel } from '@/components/textfit/LevelProfilePanel'
import { tokenizeText } from '@/lib/text-extract/tokenize'
import {
  analyzePublicText,
  FitRateLimitError,
  PUBLIC_TEXT_LIMIT,
} from '@/lib/textfit/public-queries'
import { buildShareUrl, isShareable } from '@/lib/textfit/share'
import { track } from '@/lib/analytics/client'
import { resolvedDecile, sizeBucket } from '@/lib/analytics/events'
import type { LevelProfile, ProfileLevel } from '@/lib/textfit/profile'
import { paintTokens, type SurfaceLevels } from '@/lib/textfit/paint'
import { FIT_SAMPLE } from '@/lib/textfit/sample'

/** 분석을 시작하는 최소 길이 — 한두 문장으로는 커버리지가 통계적 의미를 갖지 못한다. */
const MIN_CHARS = 120

/**
 * 처음 보이는 학년 — **고1**(랜딩 히어로와 같다). 100% 도 0% 도 아닌 자리여야 "학년을 바꾸면
 * 칠이 바뀐다" 가 보이고, 방문자 다수(고교 교사)가 자기 반을 먼저 떠올리는 지점이다.
 */
const DEFAULT_LEVEL: ProfileLevel = 6

/** 학년 조작을 멈춘 뒤 한 번만 보낸다 — 드래그 중 수십 번 보내지 않는다. */
const TRACK_DEBOUNCE_MS = 600

const TOOL_BUTTON =
  'inline-flex min-h-[44px] items-center gap-2 rounded-[var(--r-md)] border border-[var(--bd)] bg-[var(--bg)] px-4 font-display text-[13px] font-[600] text-[var(--t1)] transition-colors duration-[var(--dur-normal)] hover:bg-[var(--bg3)] active:bg-[var(--bg-strong)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--p)] disabled:cursor-not-allowed disabled:opacity-40 motion-reduce:transition-none'

/** 1차 행동 — 주묵 채움(화면에 하나씩). 판면에서 요소는 뜨지 않는다: 눌리면 1px 들어간다. */
const PRIMARY_BUTTON =
  'inline-flex min-h-[44px] items-center gap-2 rounded-[var(--r-md)] border border-[var(--ju)] bg-[var(--ju)] px-4 font-display text-[13.5px] font-[600] text-[var(--on-ju)] transition-colors duration-[var(--dur-normal)] hover:bg-[var(--ju-ink)] active:translate-y-px focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--p)] disabled:cursor-not-allowed disabled:opacity-40 motion-reduce:transition-none'

// 예시 지문은 `lib/textfit/sample.ts` 가 정본이다 — 서버가 미리 분석한 문장과 같아야 한다.

/**
 * 지문 판면을 인쇄에 **실을 수 있는가** — 지금 보이는 결과가 지금 입력칸의 그 원문을 분석한 것일 때만.
 *
 * 기본 인쇄는 낱말 장뿐이다(조작면이 「지문은 인쇄되지 않아요」 라고 말한다). 원문을 함께 내보내는 것은
 * 교사가 고르는 일이고, 그 선택은 **그 결과·그 원문**에만 유효하다 — 분석 중 · 오류 · 새 입력의 첫 화면 ·
 * 공유 결과(원문이 없다)에서는 고를 수 없다.
 */
export function canPrintPassage({
  profile,
  profileSource,
  analysed,
  loading,
  error,
  viewingShared,
  hasTokens,
}: {
  profile: LevelProfile | null
  /** 이 결과를 낸 원문(정확한 분석 입력). 공유 결과는 `null`. */
  profileSource: string | null
  analysed: string
  loading: boolean
  error: string | null
  viewingShared: boolean
  hasTokens: boolean
}): boolean {
  return (
    profile !== null &&
    profileSource !== null &&
    profileSource === analysed &&
    !loading &&
    error === null &&
    !viewingShared &&
    hasTokens
  )
}

interface Props {
  /**
   * 공유 링크(`?r=`)로 들어왔을 때 서버가 미리 해독해 넘긴 결과.
   * 해독은 서버에서 한 번만 한다 — OG 메타(`generateMetadata`)와 화면이 같은 값을 써야
   * 링크 미리보기와 실제 화면이 갈라지지 않는다.
   */
  initialShared?: LevelProfile | null
  /**
   * 서버가 도착 전에 분석해 둔 **예시 지문의 결과**(`lib/textfit/sample-profile.ts`).
   *
   * 있으면 입력칸에 예시 지문이 미리 채워지고 그 결과가 함께 뜬다 — 빈 폼이 아니라 **작동하는
   * 도구**로 시작한다(§🎯 I1·I2). 공유 링크로 들어온 경우(`initialShared`)가 우선한다 —
   * 그 사람은 받은 결과를 보러 왔다.
   */
  initialSample?: LevelProfile | null
  /** 예시 지문의 표면형 → 레벨 표 — 도착 즉시 예시 지문을 칠한다(2026-09-19 발산 A). */
  initialSampleSurfaces?: SurfaceLevels | null
}

export function PublicFitClient({
  initialShared = null,
  initialSample = null,
  initialSampleSurfaces = null,
}: Props) {
  // 공유 결과가 없고 예시 결과가 있으면 예시로 시작한다 — 입력칸과 결과가 **같은 문장**을 가리켜야 한다.
  const startsWithSample = initialShared === null && initialSample !== null
  const [text, setText] = useState(startsWithSample ? FIT_SAMPLE : '')
  const [profile, setProfile] = useState<LevelProfile | null>(initialShared ?? initialSample)
  /**
   * 인쇄할 학습지 종류. 기본은 `both` — 교사는 대개 나눠 줄 것과 걷을 것을 함께 만든다.
   */
  const [worksheetMode, setWorksheetMode] = useState<WorksheetMode>('both')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const [wordsCopied, setWordsCopied] = useState(false)
  // 공유받은 결과를 보고 있는가 — 본인이 지문을 넣는 순간 해제된다.
  const [viewingShared, setViewingShared] = useState(initialShared !== null)
  // 예시 결과를 보고 있는가 — 입력칸을 건드리는 순간 해제된다(그때부터는 내 지문이다).
  const [viewingSample, setViewingSample] = useState(startsWithSample)
  /** 표면형 → 레벨 표 — 마지막 분석의 것. 원문은 브라우저에만 있고, 칠하기도 여기서 한다. */
  const [surfaces, setSurfaces] = useState<SurfaceLevels | null>(
    startsWithSample ? initialSampleSurfaces : null,
  )
  const [level, setLevel] = useState<ProfileLevel>(DEFAULT_LEVEL)
  /** 지금 결과를 낸 원문 — 예시는 FIT_SAMPLE, 분석은 그때의 입력, 공유는 없음(`null`). */
  const [profileSource, setProfileSource] = useState<string | null>(startsWithSample ? FIT_SAMPLE : null)
  /**
   * 자료 세대 — 입력을 바꾸거나 예시를 다시 부르거나 새 결과가 올 때마다 하나 오른다.
   * 「지문도 인쇄」 선택은 고른 세대에만 묶인다 — A→B→A 로 돌아와도 예전 선택이 살아나지 않는다.
   */
  const [sourceGen, setSourceGen] = useState(0)
  const [passageChoice, setPassageChoice] = useState<{
    gen: number
    profile: LevelProfile
    source: string
  } | null>(null)
  /** 입력칸을 보고 있는가 — 칠해진 지문이 없거나, 「지문 바꾸기」 를 눌렀을 때. */
  const [editing, setEditing] = useState(!(startsWithSample && initialSampleSurfaces))
  const [sheetOpen, setSheetOpen] = useState(false)
  const inputRef = useRef<HTMLTextAreaElement>(null)
  /** 붙여 넣은 직후면 결과가 오는 대로 칠해진 지문으로 넘어간다(타이핑 중에는 넘어가지 않는다). */
  const paintOnArrival = useRef(false)
  const levelTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  // 퍼널 분모 — 이 화면에 몇 명이 왔는가. 공유 링크로 온 진입은 확산 계수의 분자다.
  useEffect(() => {
    track({ name: 'fit_viewed', props: { shared: initialShared !== null } })
    if (initialShared !== null) {
      track({ name: 'fit_share_opened', props: { valid: true } })
    }

    // 진입 1회만 — 의존성 없음이 의도다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const truncated = text.length > PUBLIC_TEXT_LIMIT
  const analysed = useMemo(() => text.slice(0, PUBLIC_TEXT_LIMIT), [text])
  const tokenization = useMemo(() => tokenizeText(analysed), [analysed])

  const tooShort = analysed.trim().length > 0 && analysed.trim().length < MIN_CHARS

  useEffect(() => {
    if (analysed.trim().length < MIN_CHARS || tokenization.uniqueFinal === 0) {
      // 공유받은 결과를 보고 있는 중이면 지우지 않는다 — 링크로 들어온 사람의 화면이
      // 입력을 시작하기도 전에 비어 버린다.
      if (!viewingShared && !viewingSample) {
        setProfile(null)
        setError(null)
      }
      return
    }

    // 예시 지문 그대로면 서버가 내려준 결과가 이미 그 문장의 결과다 — 다시 묻지 않는다.
    // (`fit_analyzed` 도 보내지 않는다. 그 이벤트는 "실제로 써 봤다" 는 뜻이고, 예시는 그게 아니다.)
    if (viewingSample) return

    let alive = true
    // 입력이 바뀌면 이전 요청을 취소한다 — 늦게 온 옛 응답이 새 결과를 덮지 않게.
    const controller = new AbortController()
    setLoading(true)

    // 입력 중 매 글자마다 조회하지 않는다 — 화면이 흔들리면 읽을 수 없다(Calm UI).
    const timer = setTimeout(() => {
      analyzePublicText(tokenization.counts, tokenization.totalWords, controller.signal)
        .then((p) => {
          if (!alive) return
          setProfile(p)
          setProfileSource(analysed)
          setSourceGen((g) => g + 1)
          setPassageChoice(null)
          setSurfaces(p.surfaces ?? {})
          setError(null)
          // 붙여 넣은 지문이면 곧바로 칠해진 모습으로 — 입력칸이 곧 결과다.
          if (paintOnArrival.current) {
            paintOnArrival.current = false
            setEditing(false)
          }
          // 내 지문으로 다시 계산됐으므로 더 이상 남의 결과가 아니다.
          setViewingShared(false)
          setViewingSample(false)
          setCopied(false)

          // "실제로 써 봤다" — 지문은 보내지 않는다(버킷·레벨만).
          track({
            name: 'fit_analyzed',
            props: {
              fitLevel: p.fitLevel,
              sizeBucket: sizeBucket(p.totalTokens),
              resolvedDecile: resolvedDecile(p.resolvedShare),
            },
          })
        })
        .catch((err: unknown) => {
          if (!alive || (err instanceof DOMException && err.name === 'AbortError')) return
          setProfile(null)
          setError(
            err instanceof FitRateLimitError
              ? `요청이 너무 잦아요. ${err.retryAfterSeconds}초 뒤 다시 시도해 주세요.`
              : '지금은 분석이 어려워요. 잠시 뒤 다시 시도해 주세요.',
          )
        })
        .finally(() => {
          if (alive) setLoading(false)
        })
    }, 700)

    return () => {
      alive = false
      controller.abort()
      clearTimeout(timer)
    }
  }, [tokenization, analysed, viewingShared, viewingSample])

  /** 칠할 조각 — 원문(브라우저에만 있다) × 마지막 분석의 레벨 표. */
  const tokens = useMemo(
    () => (surfaces && analysed.trim().length > 0 ? paintTokens(analysed, surfaces) : null),
    [surfaces, analysed],
  )

  /** 입력칸을 바꾸는 모든 경로 — 예시 결과에서 벗어난다(빈 문자열이면 결과도 비워진다). */
  function replaceText(next: string) {
    setText(next)
    // 자료가 바뀌면 지문 인쇄 선택은 그 자리에서 풀린다 — 새 자료는 새로 골라야 한다.
    setSourceGen((g) => g + 1)
    setPassageChoice(null)
    setViewingSample(false)
    if (next.trim().length === 0) {
      setEditing(true)
      setSurfaces(null)
      setSheetOpen(false)
    }
  }

  /** 예시 지문 — 서버가 미리 칠해 둔 결과가 있으면 네트워크 없이 그대로 돌아간다. */
  function loadSample() {
    if (initialSample && initialSampleSurfaces) {
      setText(FIT_SAMPLE)
      setProfile(initialSample)
      setProfileSource(FIT_SAMPLE)
      setSourceGen((g) => g + 1)
      setPassageChoice(null)
      setSurfaces(initialSampleSurfaces)
      setViewingSample(true)
      setViewingShared(false)
      setError(null)
      // 분석 중에 예시로 돌아오면 그 요청은 정리(abort)되며 `finally` 가 로딩을 끄지 않는다 —
      // 예시 결과는 이미 확정된 것이므로 여기서 끈다(안 끄면 지문 선택이 영영 막힌다).
      setLoading(false)
      setEditing(false)
      return
    }
    paintOnArrival.current = true
    replaceText(FIT_SAMPLE)
  }

  function startEditing() {
    setEditing(true)
    // 숨김이 풀린 다음 틱에 포커스 — 같은 자리에 입력칸이 선다.
    window.setTimeout(() => inputRef.current?.focus(), 0)
  }

  function changeLevel(next: ProfileLevel) {
    setLevel(next)
    if (levelTimer.current) clearTimeout(levelTimer.current)
    levelTimer.current = setTimeout(() => {
      track({ name: 'fit_level_moved', props: { level: next } })
    }, TRACK_DEBOUNCE_MS)
  }

  useEffect(() => () => {
    if (levelTimer.current) clearTimeout(levelTimer.current)
  }, [])

  function toggleSheet() {
    const next = !sheetOpen
    setSheetOpen(next)
    if (next && profile) {
      track({ name: 'fit_sheet_opened', props: { words: buildGloss(profile, tokens, level).length } })
    }
  }

  /**
   * 어려운 단어를 **단어⇥뜻** 형식으로 클립보드에 담는다.
   *
   * 왜 이 형식인가: 탭 구분은 클래스카드·퀴즐렛·엑셀이 공통으로 받는 import 형식이다.
   * 우리는 아직 학급에 단어를 배달하지 못한다(`classes` 는 명부일 뿐 전달 경로가 없다).
   * 그렇다면 최소한 **교사가 이미 쓰는 도구에 물려줄** 형태로는 내주는 게 맞다 —
   * 그게 "수업 준비 30분을 30초로" 를 오늘 지킬 수 있는 유일한 방법이다.
   */
  async function handleCopyWords() {
    if (!profile || typeof window === 'undefined') return

    const rows = profile.hardestWords
      .filter((w) => w.vLevel !== null)
      // 뜻에 탭·줄바꿈이 들어가면 붙여넣는 쪽에서 **열과 행이 밀린다**(단어와 뜻이 어긋난 채
      // 학생에게 나간다). 구분자로 쓰는 문자는 값에서 공백으로 접는다.
      .map((w) => `${w.surface}\t${(w.meaningKo ?? '').replace(/[\t\r\n]+/g, ' ').trim()}`)
    if (rows.length === 0) return

    try {
      await navigator.clipboard.writeText(rows.join('\n'))
      setWordsCopied(true)
      window.setTimeout(() => setWordsCopied(false), 2400)
    } catch {
      setError('클립보드를 쓸 수 없어요. 단어를 직접 선택해 복사해 주세요.')
    }
  }

  /**
   * 결과 링크를 클립보드에 담는다.
   *
   * 지문은 담지 않는다 — `share.ts` 가 커버리지 숫자와 단어 목록만 인코딩한다.
   * 주소창도 함께 바꿔서(`replaceState`) 새로고침·북마크에도 결과가 남게 한다.
   */
  async function handleShare() {
    if (!isShareable(profile) || typeof window === 'undefined') return

    const url = buildShareUrl(window.location.origin, profile)
    // 확산의 시작점 — 이 수 대비 `fit_share_opened` 가 교사 채널의 확산 계수다.
    track({ name: 'fit_shared', props: { fitLevel: profile.fitLevel } })

    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2400)
      window.history.replaceState(null, '', url)
    } catch {
      // 클립보드 권한이 없을 수 있다(비보안 컨텍스트·브라우저 정책).
      // 그때도 주소창은 바꿔 준다 — 사용자가 직접 복사할 수 있어야 한다.
      window.history.replaceState(null, '', url)
      setError('클립보드를 쓸 수 없어요. 주소창의 링크를 복사해 주세요.')
    }
  }

  const showPainted = !editing && tokens !== null
  const empty = text.trim().length === 0 && !viewingShared
  const passageAvailable = canPrintPassage({
    profile,
    profileSource,
    analysed,
    loading,
    error,
    viewingShared,
    hasTokens: tokens !== null,
  })
  const includePassage =
    passageAvailable &&
    passageChoice !== null &&
    passageChoice.gen === sourceGen &&
    passageChoice.profile === profile &&
    passageChoice.source === analysed

  function choosePassage(on: boolean) {
    if (!on || !passageAvailable || !profile) {
      setPassageChoice(null)
      return
    }
    setPassageChoice({ gen: sourceGen, profile, source: analysed })
  }

  const glossCount = profile && profile.uniqueContentWords > 0 ? buildGloss(profile, tokens, level).length : 0

  return (
    <div className="fit-tool flex flex-col gap-5">
      {/*
        ── 골격: 칠해지는 입력칸 (발산 A) ──
        입력칸이 곧 결과다. 붙여 넣으면 이 자리에서 원문이 칠해지고, 아래 학년 눈금이 곧 커버리지다.
      */}
      <section
        aria-label="칠해진 지문"
        className="flex flex-col gap-4 rounded-[var(--r-lg)] border border-[var(--bd)] bg-[var(--bg2)] p-4 md:p-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label htmlFor="fit-input" className="font-display text-[13px] font-[700] text-[var(--t1)]">
            영어 지문
          </label>
          <div className="flex flex-wrap gap-2">
            {showPainted && (
              <button type="button" onClick={startEditing} className={TOOL_BUTTON}>
                <PencilLine size={14} aria-hidden />
                지문 바꾸기
              </button>
            )}
            {/* 예시를 이미 보고 있으면 같은 것을 다시 부르는 버튼은 뺀다 — 390 에서 버튼 줄이 둘로 넘쳐
                증명을 밀어냈다(2026-09-19 비평 2회차). 빈 상태에서는 아래 1차 행동이 같은 일을 한다. */}
            {!viewingSample && !empty && (
              <button type="button" onClick={loadSample} className={TOOL_BUTTON}>
                <FileText size={14} aria-hidden />
                예시 지문
              </button>
            )}
            <button
              type="button"
              onClick={() => replaceText('')}
              disabled={text.length === 0}
              className={`${TOOL_BUTTON} text-[var(--t2)]`}
            >
              <RotateCcw size={14} aria-hidden />
              지우기
            </button>
          </div>
        </div>

        {/* 입력칸 — 칠해진 지문을 보는 동안은 숨겨 두고(값은 그대로), 바꾸기를 누르면 같은 자리에 선다. */}
        {/* `hidden` 속성만 쓰면 `flex` 클래스가 display 를 덮어 숨지 않는다(2026-09-19 비평 1회차) — 클래스로 끈다. */}
        <div aria-hidden={showPainted} className={showPainted ? 'hidden' : 'flex flex-col gap-2'}>
          <textarea
            ref={inputRef}
            id="fit-input"
            value={text}
            onChange={(e) => replaceText(e.target.value)}
            onPaste={() => {
              paintOnArrival.current = true
            }}
            onBlur={() => {
              if (profile && tokens && !loading) setEditing(false)
            }}
            rows={9}
            spellCheck={false}
            placeholder="교과서 본문, 모의고사 지문, 수업 프린트 — 무엇이든 붙여 넣으세요. 저장하지 않습니다."
            className="w-full resize-y rounded-[var(--r-md)] border border-[var(--bd)] bg-[var(--bg)] p-4 font-english text-[16px] leading-[1.9] text-[var(--t1)] transition-colors duration-[var(--dur-normal)] placeholder:font-body placeholder:text-[14px] placeholder:text-[var(--t2)] hover:border-[var(--t3)] focus:border-[var(--p)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)] focus-visible:ring-offset-1 motion-reduce:transition-none"
          />
          <p className="m-0 font-mono text-[11.5px] tabular-nums text-[var(--t2)]">
            {analysed.length.toLocaleString()} / {PUBLIC_TEXT_LIMIT.toLocaleString()}자
            {tooShort && <span className="ml-2 font-body"> · {MIN_CHARS}자 이상이면 칠해져요</span>}
          </p>
        </div>

        {/* ── 빈 상태 (D5) — 무엇을 하면 무엇이 보이는지, 그리고 다음 한 걸음 ── */}
        {empty && (
          <div className="flex flex-col gap-3 border-t border-[var(--bd)] pt-4">
            <FileText size={28} strokeWidth={1.5} aria-hidden className="hidden text-[var(--p)] lg:block" />
            <p className="m-0 break-keep font-ko-display text-[16px] font-[600] leading-[1.5] text-[var(--t1)]">
              붙여 넣으면 이 자리에서 바로 칠해져요.
            </p>
            <p className="m-0 break-keep font-body text-[13px] leading-[1.65] text-[var(--t2)]">
              학년을 고르면 그 학년 어휘 기준을 넘는 낱말에 면이 칠해지고, 아래 눈금에 학년마다 어휘 커버리지
              추정이 나옵니다.
            </p>
            <div>
              <button type="button" onClick={loadSample} className={PRIMARY_BUTTON}>
                <FileText size={15} aria-hidden />
                예시 지문으로 먼저 보기
              </button>
            </div>
          </div>
        )}

        {profile && profile.uniqueContentWords > 0 && (
          <PaintedPassage
            tokens={showPainted ? tokens : null}
            readings={profile.readings}
            fitLevel={profile.fitLevel as ProfileLevel | null}
            level={level}
            onLevelChange={changeLevel}
            stale={loading}
          />
        )}
      </section>

      {error && (
        <p
          role="alert"
          className="m-0 rounded-[var(--r-md)] border border-[var(--memory-risk)] bg-[var(--bg2)] px-4 py-3 font-body text-[13.5px] text-[var(--memory-risk-ink)]"
        >
          {error}
        </p>
      )}

      <LevelProfilePanel
        profile={profile}
        loading={loading}
        truncated={truncated}
        shared={viewingShared}
        sample={viewingSample}
        onShare={isShareable(profile) ? handleShare : undefined}
        shareCopied={copied}
        onCopyWords={profile && profile.hardestWords.length > 0 ? handleCopyWords : undefined}
        wordsCopied={wordsCopied}
      />

      {/*
        커버리지 사다리 **다음**에 온다. 사다리는 "이 지문이 누구에게 맞나" 를 말하고
        이 칸은 "그래서 무엇을 손봐야 하나" 를 말한다 — 순서가 그렇다.
        조회에 실패하면 스스로 아무것도 그리지 않는다.
      */}
      <CurriculumPanel profile={profile} />

      {/*
        ── 출력 면: 학급에 나눠 줄 한 장 (발산 B) ──
        별도 화면이 아니다. 버튼 뒤에 펼쳐지고, 같은 판면이 인쇄의 첫 장이 된다.
        여기까지 온 사람은 "이 지문을 쓰겠다" 고 정한 사람이다 — 그 종이가 교무실에 남는다.
      */}
      {profile && profile.uniqueContentWords > 0 && (
        <section aria-label="수업에 쓰기" className="flex flex-col gap-4">
          <button
            type="button"
            aria-expanded={sheetOpen}
            aria-controls="fit-class-sheet"
            onClick={toggleSheet}
            className={`${PRIMARY_BUTTON} self-start`}
          >
            <Printer size={15} aria-hidden />
            {sheetOpen ? '한 장 접기' : '학급에 나눠 줄 한 장으로'}
          </button>

          {sheetOpen && (
            <div id="fit-class-sheet" className="flex flex-col gap-4">
              <ClassSheet profile={profile} tokens={tokens} level={level} variant="screen" />
              <WorksheetControls
                mode={worksheetMode}
                onModeChange={setWorksheetMode}
                wordCount={profile.hardestWords.length}
                passage={{
                  available: passageAvailable,
                  checked: includePassage,
                  onChange: choosePassage,
                  unavailable: profileSource === null || viewingShared ? 'no-source' : 'not-ready',
                }}
              />
            </div>
          )}

          {/*
            화면에 안 보인다 — 인쇄에서만 켜진다(globals.css 의 .vf-sheet).
            지문 판면은 교사가 「지문도 함께 인쇄」 를 고른 그 자료일 때만 첫 장이 된다. 기본은 낱말 장뿐.
          */}
          <Worksheet
            profile={profile}
            mode={worksheetMode}
            prelude={
              includePassage ? (
                <ClassSheet profile={profile} tokens={tokens} level={level} variant="print" />
              ) : undefined
            }
          />
          <span className="sr-only" aria-live="polite">
            {sheetOpen ? `한 장이 펼쳐졌어요 — 난외 풀이 ${glossCount}개` : ''}
          </span>
        </section>
      )}
    </div>
  )
}
