// apps/web/src/components/workspace/FloatingAudioPlayer.tsx
//
// v06.42 — 하단 고정형 바 재설계 (theme-aware frosted paper-glass).
//
// 표면은 `--mat-glass-*`(테마별 종이/먹 글라스), 글자는 ink 토큰(--t1/t2/t3),
// 액센트는 --p(비텍스트만) + ink-flip(--t1/--bg, 텍스트 동반 버튼). 라이트·다크 모두 대비 충분.
//   (이전 `bg-[color-mix(in_srgb,var(--t1)_95%,transparent)] + text-white` 는 --t1=텍스트 토큰이라 다크모드 흰-위-흰 가독성 0 버그였음.)
//
// 디자인 원칙:
//   · 하단 고정 바 — fixed bottom-0 가장자리 flush(여백·radius 없음) + 상단 hairline + 위로 향한 soft shadow
//     + 콘텐츠 중앙 정렬(max-w 920) + 모바일 safe-area-inset 하단 패딩 · translate-y-full 로 숨김
//   · iOS 세그먼트 컨트롤(소스·모드) · Lora 영문 Step Hero · tabular-nums 시간
//   · 모든 인터랙티브: hover/active/focus-visible/disabled 4상태 · 터치타겟 ≥44px(보이는 원이 작으면 ::before 로 누름 영역만 넓힌다)
//
// 듀얼 소스 구조 보존:
//   ● 브라우저 음성 (TTS): 문장/단락/전체/따라하기
//   ● 원어민 보이스 (LibriVox): 챕터 스트림 — 문장 단위 X

'use client'

import {
  ChevronDown,
  ChevronsLeft,
  ChevronsRight,
  ExternalLink,
  Mic,
  Pause,
  Play,
  RotateCcw,
  SkipBack,
  SkipForward,
  StepForward,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react'
import { useEffect, useId, useRef, useState, type ReactNode } from 'react'

import { useTTS, type PlayMode, type SentenceItem } from '@/lib/workspace/tts-controller'
import {
  formatAudioTime,
  type ChapterAudio,
  type ChapterAudioPart,
} from '@/lib/workspace/chapter-audio'

import { VoicePickerPopover } from './VoicePickerPopover'
import { POPOVER_MENU } from '@/components/ui/tines-kit'
import { usePopoverFocus } from '@/lib/ui/use-popover-focus'

export type AudioSource = 'browser' | 'librivox'

interface Props {
  /** 챕터 전체 sentence 큐 (브라우저 TTS) */
  sentences: SentenceItem[]
  /** 닫기 (player 숨김) */
  onClose: () => void
  /** 항상 보임 여부 */
  isVisible: boolean
  docked?: boolean
  dismissible?: boolean
  /** 현재 챕터의 LibriVox 보이스 — null 이면 브라우저 전용 */
  chapterAudio?: ChapterAudio | null
  /** 활성 소스 (page.tsx 보유) */
  source: AudioSource
  /** 소스 토글 (사용자 명시 선택 — LS 저장) */
  onSourceChange: (s: AudioSource) => void
  /**
   * Book navigation shares the playback surface instead of adding a separate footer.
   */
  navigation?: ReactNode
  onBrowserQueueEnd?: () => void
  onChapterAudioEnd?: () => void
  autoPlayChapter?: boolean
}

const MODE_OPTIONS: { mode: PlayMode; label: string; tooltip: string }[] = [
  { mode: 'sentence', label: '문장', tooltip: '한 문장만 듣기' },
  { mode: 'paragraph', label: '단락', tooltip: '현재 단락만 듣기' },
  { mode: 'all', label: '전체', tooltip: '챕터 전체 듣기' },
  { mode: 'step', label: '따라하기', tooltip: '문장 한 개씩 듣고 따라 말하기' },
]

const SPEED_OPTIONS = [0.75, 1.0, 1.25, 1.5] as const

// 공용 인터랙션 토큰 — focus-visible 링 (모든 버튼 일관)
const RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg)]'

export function FloatingAudioPlayer({
  sentences,
  onClose,
  isVisible,
  docked = false,
  dismissible = true,
  chapterAudio,
  source,
  onSourceChange,
  navigation,
  onBrowserQueueEnd,
  onChapterAudioEnd,
  autoPlayChapter = false,
}: Props) {
  const tts = useTTS()
  const audioRef = useRef<HTMLAudioElement>(null)
  const hasVoice = !!chapterAudio

  // 현재 챕터의 오디오 파트들 (다권=여러 파트, flat=1파트). 순차 재생.
  const parts: ChapterAudioPart[] =
    chapterAudio?.parts && chapterAudio.parts.length > 0
      ? chapterAudio.parts
      : chapterAudio
        ? [
            {
              url: chapterAudio.url,
              title: chapterAudio.title,
              reader: chapterAudio.reader,
              secs: chapterAudio.secs,
            },
          ]
        : []
  const [partIdx, setPartIdx] = useState(0)
  const chapterKey = chapterAudio?.url ?? null
  useEffect(() => {
    setPartIdx(0)
  }, [chapterKey])
  const currentPart = parts[partIdx] ?? parts[0] ?? null
  useEffect(() => {
    if (!audioRef.current) return
    audioRef.current.volume = tts.state.volume
    audioRef.current.muted = tts.state.muted
  }, [tts.state.volume, tts.state.muted, chapterKey])

  // 소스 전환 부수효과 — 상호 배타 재생.
  useEffect(() => {
    if (!hasVoice) return
    if (source === 'librivox') {
      tts.stop()
    } else {
      audioRef.current?.pause()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [source, hasVoice])

  return (
    <div
      role="region"
      aria-label="오디오 플레이어"
      data-reader-audio-player
      // bottom = 하단 탭 높이(모바일). z-70 이라 탭을 덮을 수는 있지만, 글래스 배경이라
      // 탭이 비쳐 보이면서 탭 자리를 먹는다 — 앱 프레임을 페이지가 조용히 가리는 셈이다.
      // 그 위에 얹는다. md 이상은 `--tabbar-h: 0px` 라 종전대로 가장자리 flush.
      // 숨김 상태에서 `pointer-events-none` 은 필수다 — bottom 이 0 이 아니게 되면서
      // translate 로 내려간 자리가 **탭 바 위**가 되어, 없는 플레이어가 탭 터치를 먹는다.
      className={`z-[70] border-t border-[var(--bd)] text-[var(--t1)] shadow-[0_-8px_32px_-12px_rgba(0,0,0,0.28)] ${
        docked
          ? `relative shrink-0 ${isVisible ? '' : 'hidden'}`
          : `fixed bottom-[var(--tabbar-h)] left-0 right-0 transition-transform duration-[var(--dur-slow)] ease-[var(--ease-ios-spring)] md:left-[var(--sidebar-w,240px)] ${
              isVisible ? 'translate-y-0' : 'pointer-events-none translate-y-full'
            }`
      }`}
      style={{
        background: 'var(--mat-glass-bg-thick)',
        backdropFilter: 'blur(24px) saturate(1.6)',
        WebkitBackdropFilter: 'blur(24px) saturate(1.6)',
      }}
    >
      {/* 하단 고정 바 — 가장자리 flush · 상단 hairline + 위로 향한 soft shadow · 콘텐츠는 중앙 정렬 · 최소 높이 */}
      <div className={`mx-auto flex w-full flex-col px-3 pb-[max(0.25rem,env(safe-area-inset-bottom))] sm:px-5 ${navigation ? 'max-w-[1120px] gap-0.5 pt-0.5' : 'max-w-[920px] gap-1 pt-1 sm:pt-2'}`}>
        {navigation && <div data-player-navigation className="flex min-w-0 items-center gap-1 border-b border-[color-mix(in_srgb,var(--bd)_55%,transparent)] sm:gap-3">
          <div className="min-w-0 flex-1">{navigation}</div>
          {hasVoice && <CompactSelect ariaLabel="듣기 소스" value={source} onChange={onSourceChange} options={SOURCE_OPTIONS}
            icon={source === 'librivox' ? <Mic size={14} aria-hidden /> : <Volume2 size={14} aria-hidden />} />}
        </div>}
        {/* 소스 토글 (보이스 연결된 챕터만) */}
        {hasVoice && !navigation && (
          <SourceToggleRow source={source} onSourceChange={onSourceChange} onClose={dismissible ? onClose : undefined} />
        )}

        {/* 영구 오디오 엘리먼트 */}
        {chapterAudio && currentPart && (
          <audio ref={audioRef} src={currentPart.url} preload="none" className="hidden" />
        )}

        {/* 브라우저 음성 body */}
        <div className={source === 'browser' || !hasVoice ? '' : 'hidden'}>
          <BrowserBody sentences={sentences} onClose={onClose} hideClose={hasVoice || !dismissible} onQueueEnd={onBrowserQueueEnd} compact={Boolean(navigation)} />
        </div>

        {/* 원어민 보이스 body */}
        {chapterAudio && (
          <div className={source === 'librivox' ? '' : 'hidden'}>
            <LibriVoxBody
              audio={chapterAudio}
              audioRef={audioRef}
              parts={parts}
              partIdx={partIdx}
              setPartIdx={setPartIdx}
              active={source === 'librivox'}
              onChapterEnd={onChapterAudioEnd}
              autoPlayChapter={autoPlayChapter}
            />
          </div>
        )}
      </div>
    </div>
  )
}

const SOURCE_OPTIONS = [
  { key: 'browser', label: '브라우저 음성', icon: <Volume2 size={11} aria-hidden /> },
  { key: 'librivox', label: '원어민 성우', icon: <Mic size={11} aria-hidden /> },
] satisfies { key: AudioSource; label: string; icon: ReactNode }[]

function CompactSelect<T extends string>({ ariaLabel, value, options, onChange, icon }: {
  ariaLabel: string
  value: T
  options: readonly { key: T; label: string }[]
  onChange: (value: T) => void
  icon?: ReactNode
}) {
  return (
    <label className="relative flex h-11 min-w-11 shrink-0 cursor-pointer items-center justify-center gap-1 rounded-[var(--r-md)] px-1.5 text-xs font-semibold text-[var(--t1)] focus-within:ring-2 focus-within:ring-[var(--p)]">
      {icon}
      <span aria-hidden className={icon ? 'hidden sm:inline' : 'whitespace-nowrap'}>{options.find(option => option.key === value)?.label}</span>
      <ChevronDown aria-hidden size={12} />
      <select aria-label={ariaLabel} value={value} onChange={event => onChange(event.target.value as T)} className="absolute inset-0 h-full w-full cursor-pointer opacity-0">
        {options.map(option => <option key={option.key} value={option.key}>{option.label}</option>)}
      </select>
    </label>
  )
}

// ─── iOS 세그먼트 컨트롤 (소스·모드 공용) ─────────────────
function Segmented<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
  size = 'md',
}: {
  options: { key: T; label: string; icon?: React.ReactNode; tooltip?: string }[]
  value: T
  onChange: (v: T) => void
  ariaLabel: string
  size?: 'sm' | 'md'
}) {
  const pad = size === 'sm' ? 'px-2 py-1 text-[10.5px]' : 'px-3 py-1 text-[12px]'
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className="inline-flex items-center gap-1 rounded-[var(--r-ios-pill)] bg-[var(--bg2)] p-1"
    >
      {options.map((o) => {
        const active = value === o.key
        return (
          <button
            key={o.key}
            type="button"
            role="tab"
            aria-selected={active}
            title={o.tooltip}
            onClick={() => onChange(o.key)}
            className={`inline-flex items-center gap-1 rounded-[var(--r-ios-pill)] font-display font-[700] transition-all duration-[var(--dur-ios-fast)] ${pad} ${RING} ${
              active
                ? 'bg-[var(--t1)] text-[var(--bg)] shadow-[var(--sh-ios-1)]'
                : 'text-[var(--t2)] hover:bg-[var(--bg3)] hover:text-[var(--t1)]'
            }`}
          >
            {o.icon}
            {o.label}
          </button>
        )
      })}
    </div>
  )
}

// ─── 소스 토글 row ───────────────────────────────────────
function SourceToggleRow({
  source,
  onSourceChange,
  onClose,
}: {
  source: AudioSource
  onSourceChange: (s: AudioSource) => void
  onClose?: () => void
}) {
  const segmented = (
    <Segmented<AudioSource>
      ariaLabel="듣기 소스"
      size="sm"
      value={source}
      onChange={onSourceChange}
      options={SOURCE_OPTIONS}
    />
  )
  return (
    <div className="flex items-center justify-between gap-2">
      {segmented}
      {onClose && <CloseButton onClose={onClose} />}
    </div>
  )
}

function CloseButton({ onClose }: { onClose: () => void }) {
  return (
    <button
      type="button"
      onClick={onClose}
      aria-label="닫기"
      className={`relative before:absolute before:content-[''] before:-inset-1.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[var(--t2)] transition-colors duration-[var(--dur-ios-fast)] hover:bg-[var(--bg2)] hover:text-[var(--t1)] ${RING}`}
    >
      <X size={14} aria-hidden />
    </button>
  )
}

// ─── 브라우저 음성 body ───────────────────────────────────
function BrowserBody({
  sentences,
  onClose,
  hideClose,
  onQueueEnd,
  compact,
}: {
  sentences: SentenceItem[]
  onClose: () => void
  hideClose: boolean
  onQueueEnd?: () => void
  compact: boolean
}) {
  const tts = useTTS()
  const { state, mode } = { state: tts.state.state, mode: tts.state.mode }
  const isPlaying = state === 'playing'
  const isPaused = state === 'paused'
  const isAwaitingRepeat = state === 'awaiting_repeat'
  const isIdle = state === 'idle'
  const isStepMode = mode === 'step'
  const isStepActive = isStepMode && !isIdle

  const currentIdx = tts.state.currentQueueIdx ?? 0
  const total = tts.state.totalSentences || sentences.length

  function handlePlayPause() {
    if (isPlaying) {
      tts.pause()
      return
    }
    if (isPaused) {
      tts.resume()
      return
    }
    if (sentences.length > 0) {
      if (onQueueEnd) tts.playFromMode(mode, sentences, 0, onQueueEnd)
      else tts.playFromMode(mode, sentences, 0)
    }
  }

  function handleSpeedChange() {
    const i = SPEED_OPTIONS.indexOf(tts.state.rate as (typeof SPEED_OPTIONS)[number])
    const next = SPEED_OPTIONS[(i + 1) % SPEED_OPTIONS.length]!
    tts.setRate(next)
  }

  // countdown ring 비율 (0~1) — awaiting_repeat 일 때만 의미.
  const countdownRatio =
    isAwaitingRepeat && tts.state.repeatTotalSec > 0
      ? Math.max(0, Math.min(1, (tts.state.repeatCountdown ?? 0) / tts.state.repeatTotalSec))
      : 1

  // 재생/일시정지 버튼 (step·non-step 공용 — focal, ink-flip)
  const playBtn = (
    <button
      type="button"
      onClick={handlePlayPause}
      aria-label={isPlaying ? '일시정지' : '재생'}
      // T-0483 — 보이는 원은 40 그대로, 누름 영역만 ::before 로 44(닫기 · 속도 버튼과 같은 방식)
      className={`relative before:absolute before:content-[''] before:-inset-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--t1)] text-[var(--bg)] shadow-[var(--sh-ios-2)] transition-transform duration-[var(--dur-ios-fast)] hover:scale-105 active:scale-95 ${RING}`}
    >
      {isPlaying ? <Pause size={17} aria-hidden /> : <Play size={17} className="ml-0.5" aria-hidden />}
    </button>
  )

  return (
    <div className="flex flex-col gap-2">
      {/* Step Hero — 따라하기 모드 활성 시만 (문장 텍스트 노출 필요) */}
      {isStepActive && tts.state.currentText && (
        <StepHero
          stepNumber={currentIdx + 1}
          totalSteps={total}
          text={tts.state.currentText}
          isAwaitingRepeat={isAwaitingRepeat}
          countdown={tts.state.repeatCountdown}
        />
      )}

      {/* ── 단일 컨트롤 행 (최소 높이) ── */}
      <div className={`flex flex-wrap items-center gap-y-1 ${compact ? 'min-h-11 gap-x-1 sm:gap-x-2' : 'gap-x-2'}`}>
        {compact && <div className="sm:hidden"><CompactSelect ariaLabel="듣기 모드" value={mode} onChange={value => tts.setMode(value)}
          options={MODE_OPTIONS.map(option => ({ key: option.mode, label: option.label }))} /></div>}
        <div className={compact ? 'hidden sm:block' : undefined}>
          <Segmented<PlayMode>
            ariaLabel="듣기 모드"
            size="sm"
            value={mode}
            onChange={(m) => tts.setMode(m)}
            options={MODE_OPTIONS.map((o) => ({ key: o.mode, label: o.label, tooltip: onQueueEnd && o.mode === 'all' ? '다음 장면까지 이어 듣기' : o.tooltip }))}
          />
        </div>

        {/* 트랜스포트 — 문장 단위 (단락은 모드로, 정지는 닫기/일시정지로) */}
        {isStepActive ? (
          <div className="flex items-center gap-1">
            <TransportButton
              onClick={() => tts.stepReplay()}
              label="이 문장 다시 듣기"
              icon={<RotateCcw size={15} aria-hidden />}
            />
            <div className="relative">
              {isAwaitingRepeat && (
                <svg className="pointer-events-none absolute inset-0 -m-1" width="52" height="52" viewBox="0 0 52 52" aria-hidden>
                  <circle cx="26" cy="26" r="23" fill="none" stroke="var(--bd)" strokeWidth="2.5" />
                  <circle
                    cx="26" cy="26" r="23" fill="none" stroke="var(--success)" strokeWidth="2.5" strokeLinecap="round"
                    strokeDasharray={`${2 * Math.PI * 23}`}
                    strokeDashoffset={`${2 * Math.PI * 23 * (1 - countdownRatio)}`}
                    style={{ transform: 'rotate(-90deg)', transformOrigin: '26px 26px', transition: 'stroke-dashoffset 1000ms linear' }}
                  />
                </svg>
              )}
              {playBtn}
            </div>
            <button
              type="button"
              onClick={() => tts.stepAdvance()}
              aria-label="다음 문장"
              title="다음 문장"
              disabled={currentIdx + 1 >= total && !isAwaitingRepeat}
              className={`relative before:absolute before:content-[''] before:-inset-y-1 flex h-9 items-center gap-1 rounded-[var(--r-ios-pill)] bg-[var(--t1)] px-3 font-display text-[12px] font-[700] text-[var(--bg)] transition-all duration-[var(--dur-ios-fast)] hover:opacity-90 active:scale-95 disabled:cursor-not-allowed disabled:opacity-40 ${RING}`}
            >
              다음
              <StepForward size={12} aria-hidden />
            </button>
          </div>
        ) : (
          // T-0483 — gap-2: 이전 · 재생 · 다음 세 누름 영역(각 44)이 서로 겹치지 않게 한다(gap-1 이면 줄 폭 128 에 44×3 이 안 들어간다)
          <div className="flex items-center gap-2">
            <TransportButton
              onClick={() => !isIdle && tts.prevSentence()}
              disabled={isIdle}
              label="이전 문장"
              icon={<SkipBack size={15} aria-hidden />}
            />
            {playBtn}
            <TransportButton
              onClick={() => !isIdle && tts.nextSentence()}
              disabled={isIdle}
              label="다음 문장"
              icon={<SkipForward size={15} aria-hidden />}
            />
          </div>
        )}

        {/* 진행바 + 위치 (non-step · ≥sm) */}
        {!isStepMode && (
          <div className="hidden min-w-0 flex-1 items-center gap-2 sm:flex">
            <div className="h-[3px] flex-1 overflow-hidden rounded-full bg-[var(--bd)]">
              <div
                className="h-full rounded-full bg-[var(--p)] transition-[width] duration-[var(--dur-slow)]"
                style={{ width: `${total > 0 ? Math.round(((currentIdx + 1) / total) * 100) : 0}%` }}
                aria-hidden
              />
            </div>
            <span data-player-position className="shrink-0 font-mono text-[10.5px] tabular-nums text-[var(--t2)]">
              <span className="text-[var(--t1)]">{currentIdx + 1}</span>
              <span className="mx-0.5 text-[var(--t2)]">/</span>
              {total}
            </span>
          </div>
        )}

        {/* 우측 — 속도 · voice · 닫기 */}
        <div className="ml-auto flex items-center gap-2">
          <SpeedButton rate={tts.state.rate} onClick={handleSpeedChange} />
          <VolumeControl browserVoice />
          <VoicePickerPopover compact />
          {!hideClose && <CloseButton onClose={onClose} />}
        </div>
      </div>
    </div>
  )
}

// ─── Transport button (정제된 ghost button, 터치타겟 40px) ──
function TransportButton({
  onClick,
  disabled,
  label,
  icon,
}: {
  onClick: () => void
  disabled?: boolean
  label: string
  icon: React.ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
      className={`relative before:absolute before:content-[''] before:-inset-1 flex h-9 w-9 items-center justify-center rounded-full text-[var(--t2)] transition-all duration-[var(--dur-ios-fast)] hover:bg-[var(--bg2)] hover:text-[var(--t1)] active:scale-95 disabled:opacity-30 disabled:hover:bg-transparent ${RING}`}
    >
      {icon}
    </button>
  )
}

// ─── 속도 토글 버튼 (브라우저·LibriVox 공용 룩) ──────────
function SpeedButton({ rate, onClick }: { rate: number; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`재생 속도 ${rate}x`}
      title="재생 속도"
      className={`relative before:absolute before:content-[''] before:-inset-1.5 inline-flex h-8 min-w-[40px] shrink-0 items-center justify-center rounded-[var(--r-ios-pill)] border border-[var(--bd)] px-2 font-mono text-[10.5px] font-[700] tabular-nums text-[var(--t2)] transition-colors duration-[var(--dur-ios-fast)] hover:border-[var(--p)] hover:bg-[var(--bg2)] hover:text-[var(--t1)] ${RING}`}
    >
      {rate}x
    </button>
  )
}

function VolumeControl({ browserVoice = false }: { browserVoice?: boolean }) {
  const tts = useTTS()
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const id = useId()
  const silent = tts.state.muted || tts.state.volume === 0
  useEffect(() => {
    if (!open) return
    const outside = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false)
    }
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation()
        setOpen(false)
      }
    }
    document.addEventListener('pointerdown', outside)
    root.current?.addEventListener('keydown', escape)
    const element = root.current
    return () => {
      document.removeEventListener('pointerdown', outside)
      element?.removeEventListener('keydown', escape)
    }
  }, [open])
  return <div ref={root} className="relative">
    <button type="button" aria-label="볼륨 조절" title={silent ? '음소거됨 · 볼륨 조절' : `볼륨 ${Math.round(tts.state.volume * 100)}%`} aria-expanded={open} aria-controls={open ? id : undefined}
      onClick={() => setOpen(value => !value)} className={`-my-0.5 grid size-11 shrink-0 place-items-center rounded-full text-[var(--t2)] hover:bg-[var(--bg2)] ${RING}`}>
      {silent ? <VolumeX size={16} aria-hidden /> : <Volume2 size={16} aria-hidden />}
    </button>
    {open && <VolumePanel id={id} browserVoice={browserVoice} silent={silent} />}
  </div>
}

function VolumePanel({ id, browserVoice, silent }: { id: string; browserVoice: boolean; silent: boolean }) {
  const tts = useTTS()
  const panel = useRef<HTMLDivElement>(null)
  usePopoverFocus(panel)
  const percent = silent ? 0 : Math.round(tts.state.volume * 100)
  return <div ref={panel} id={id} role="group" aria-label="음량 설정" className={`${POPOVER_MENU} absolute bottom-[calc(100%+8px)] right-0 z-[80] w-60 p-2`}>
    <div className="flex items-center gap-2">
      <button type="button" aria-label={silent ? '음소거 해제' : '음소거'} aria-pressed={silent} onClick={() => {
        if (silent && tts.state.volume === 0) tts.setVolume(1)
        else tts.setMuted(!tts.state.muted)
      }} className={`grid size-11 shrink-0 place-items-center rounded-full text-[var(--t1)] hover:bg-[var(--bg2)] ${RING}`}>
        {silent ? <VolumeX size={16} aria-hidden /> : <Volume2 size={16} aria-hidden />}
      </button>
      <input type="range" min={0} max={100} step={5} value={percent} onChange={event => tts.setVolume(Number(event.target.value) / 100)} aria-label="볼륨" aria-valuetext={`${percent}%`} className={`audio-seek h-11 min-w-0 flex-1 cursor-pointer accent-[var(--p)] ${RING}`} />
      <output className="w-9 shrink-0 text-right font-mono text-[11px] text-[var(--t2)]">{percent}%</output>
    </div>
    {browserVoice && <p className="break-keep px-2 pb-1 text-[10px] text-[var(--t2)]">음량 변경은 다음 문장부터 적용</p>}
  </div>
}

// ─── Step Hero — 문장 텍스트 hero 카드 ──────────────────
function StepHero({
  stepNumber,
  totalSteps,
  text,
  isAwaitingRepeat,
  countdown,
}: {
  stepNumber: number
  totalSteps: number
  text: string
  isAwaitingRepeat: boolean
  countdown: number | null
}) {
  return (
    <div className="flex flex-col gap-2 rounded-[var(--r-ios-lg)] border border-[var(--bd)] bg-[var(--bg2)] px-4 py-3">
      {/* meta: step number + status */}
      <div className="flex items-center justify-between gap-3">
        <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-[var(--t2)]">
          STEP <span className="font-display tabular-nums text-[var(--t1)]">{stepNumber}</span>
          <span className="mx-1 text-[var(--t2)]">/</span>
          <span className="font-display tabular-nums text-[var(--t2)]">{totalSteps}</span>
        </span>
        <span
          className={`inline-flex items-center gap-2 font-display text-[11px] font-[700] transition-colors ${
            isAwaitingRepeat ? 'text-[var(--success)]' : 'text-[var(--t2)]'
          }`}
        >
          <span
            aria-hidden
            className={`inline-block h-1.5 w-1.5 rounded-full ${
              isAwaitingRepeat ? 'animate-pulse bg-[var(--success)]' : 'bg-[var(--t4)]'
            }`}
          />
          {isAwaitingRepeat
            ? countdown != null
              ? `따라 말해 보세요 · ${countdown}s`
              : '따라 말해 보세요'
            : '듣는 중'}
        </span>
      </div>

      {/* sentence — Lora hero */}
      <p className="font-english text-[18px] leading-relaxed text-[var(--t1)] sm:text-[20px]">
        {text}
      </p>
    </div>
  )
}

// ─── 원어민 보이스 body (LibriVox — 로직 보존, 색만 재설계) ──
function LibriVoxBody({
  audio,
  audioRef,
  parts,
  partIdx,
  setPartIdx,
  active,
  onChapterEnd,
  autoPlayChapter,
}: {
  audio: ChapterAudio
  audioRef: React.RefObject<HTMLAudioElement>
  parts: ChapterAudioPart[]
  partIdx: number
  setPartIdx: (i: number) => void
  /** 지금 원어민 보이스가 활성 소스인가 — 아니면 늦게 온 재생 실패를 보이지 않는다 */
  active: boolean
  onChapterEnd?: () => void
  autoPlayChapter: boolean
}) {
  const [playing, setPlaying] = useState(false)
  /** 재생 실패(T-0341) — 그 실패가 난 소스 URL 에 묶는다. 지금 소스와 같을 때만 보인다(자동 재시도 없음) */
  const [failedSrc, setFailedSrc] = useState<string | null>(null)
  const [cur, setCur] = useState(0)
  const [dur, setDur] = useState(parts[partIdx]?.secs ?? audio.secs ?? 0)
  const [rate, setRate] = useState(1.0)

  const multiPart = parts.length > 1
  const currentPart = parts[partIdx] ?? parts[0] ?? null

  const partIdxRef = useRef(partIdx)
  partIdxRef.current = partIdx
  const partsLenRef = useRef(parts.length)
  partsLenRef.current = parts.length
  const rateRef = useRef(rate)
  rateRef.current = rate
  const autoPlayNextRef = useRef(false)
  const didAutoPlayChapter = useRef(false)
  const srcRef = useRef(currentPart?.url ?? null)
  srcRef.current = currentPart?.url ?? null
  const activeRef = useRef(active)
  activeRef.current = active
  /** 재생 시도 세대 — 파트 · 챕터 교체 · 소스 전환 · 언마운트가 올리면 그 전 시도의 늦은 거부는 버린다 */
  const playGen = useRef(0)
  useEffect(() => {
    playGen.current++
    setFailedSrc(null)
    // 숨겨져도(소스 browser) 마운트는 남는다 — 비활성이 되면 대기 중이던 다음 파트 자동 재생을 버린다
    if (!active) autoPlayNextRef.current = false
  }, [currentPart?.url, active])
  useEffect(() => () => {
    playGen.current++
  }, [])

  /** play() 한 번 — 거부는 삼키지 않고, 같은 세대 · 같은 소스 · 활성일 때만 실패로 보인다 */
  function attemptPlay(el: HTMLAudioElement) {
    if (!activeRef.current) return
    const gen = ++playGen.current
    const src = srcRef.current
    setFailedSrc(null)
    let p: Promise<void> | undefined
    try {
      p = el.play()
    } catch {
      p = Promise.reject(new Error('play threw'))
    }
    if (p && typeof p.catch === 'function')
      p.catch(() => {
        if (gen !== playGen.current || !activeRef.current || srcRef.current !== src) return
        setFailedSrc(src)
      })
  }

  useEffect(() => {
    const el = audioRef.current
    if (!el) return
    const onTime = () => setCur(el.currentTime)
    const onMeta = () => {
      if (Number.isFinite(el.duration) && el.duration > 0) setDur(el.duration)
    }
    const onPlay = () => {
      setPlaying(true)
      setFailedSrc(null)
    }
    // 네이티브 미디어 오류(파일을 못 받음 · 해독 실패) — 활성일 때 지금 소스의 실패로 보인다
    const onError = () => {
      if (!activeRef.current) return
      setPlaying(false)
      setFailedSrc(srcRef.current)
    }
    const onPause = () => setPlaying(false)
    const onEnded = () => {
      // 비활성(숨김)일 때 늦게 온 ended 는 파트를 넘기거나 뒤에서 다시 재생하지 않는다
      if (!activeRef.current) return
      if (partIdxRef.current < partsLenRef.current - 1) {
        autoPlayNextRef.current = true
        setPartIdx(partIdxRef.current + 1)
      } else {
        setPlaying(false)
        setCur(0)
        onChapterEnd?.()
      }
    }
    el.addEventListener('timeupdate', onTime)
    el.addEventListener('loadedmetadata', onMeta)
    el.addEventListener('play', onPlay)
    el.addEventListener('pause', onPause)
    el.addEventListener('ended', onEnded)
    el.addEventListener('error', onError)
    setPlaying(!el.paused)
    setCur(el.currentTime)
    if (Number.isFinite(el.duration) && el.duration > 0) setDur(el.duration)
    return () => {
      el.removeEventListener('timeupdate', onTime)
      el.removeEventListener('loadedmetadata', onMeta)
      el.removeEventListener('play', onPlay)
      el.removeEventListener('pause', onPause)
      el.removeEventListener('ended', onEnded)
      el.removeEventListener('error', onError)
    }
  }, [audioRef, setPartIdx, onChapterEnd])

  useEffect(() => {
    if (!active || !autoPlayChapter || didAutoPlayChapter.current || !audioRef.current) return
    didAutoPlayChapter.current = true
    attemptPlay(audioRef.current)
    // Keep a single attempt for this chapter even after a media error.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, autoPlayChapter, audioRef])

  useEffect(() => {
    setCur(0)
    setDur(parts[partIdx]?.secs ?? 0)
    const el = audioRef.current
    if (!el) return
    if (autoPlayNextRef.current) {
      autoPlayNextRef.current = false
      if (!activeRef.current) return
      el.playbackRate = rateRef.current
      attemptPlay(el)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [partIdx])

  const total = dur && Number.isFinite(dur) && dur > 0 ? dur : currentPart?.secs ?? 0

  function goPart(next: number) {
    if (next < 0 || next >= parts.length || next === partIdx) return
    autoPlayNextRef.current = playing
    setPartIdx(next)
  }

  function toggle() {
    const el = audioRef.current
    if (!el) return
    if (el.paused) {
      el.playbackRate = rate
      attemptPlay(el)
    } else {
      el.pause()
    }
  }

  /** 같은 지금 소스를 학습자가 한 번 다시 시도 — 미디어 오류였으면 그 소스를 다시 불러온 뒤 재생 */
  function retry() {
    const el = audioRef.current
    if (!el || !failedSrc || failedSrc !== currentPart?.url) return
    if (el.error) el.load()
    el.playbackRate = rate
    attemptPlay(el)
  }
  const failed = active && !!failedSrc && failedSrc === currentPart?.url

  function skip(deltaSec: number) {
    const el = audioRef.current
    if (!el) return
    const target = el.currentTime + deltaSec
    const upper = total > 0 ? total : target
    const next = Math.max(0, Math.min(target, upper))
    el.currentTime = next
    setCur(next)
  }

  function seek(v: number) {
    const el = audioRef.current
    if (!el) return
    el.currentTime = v
    setCur(v)
  }

  function cycleRate() {
    const i = SPEED_OPTIONS.indexOf(rate as (typeof SPEED_OPTIONS)[number])
    const next = SPEED_OPTIONS[(i + 1) % SPEED_OPTIONS.length]!
    setRate(next)
    const el = audioRef.current
    if (el) el.playbackRate = next
  }

  return (
    <div className="flex flex-col gap-1">
    {/* 재생 실패 안내 — 상태 영역은 늘 두고 내용만 바꾼다(읽어 주기). 다시 시도는 학습자가 고를 때만 */}
    <div role="status" data-testid="librivox-status" className={failed ? 'flex flex-wrap items-center gap-2 py-1' : ''}>
      {failed && (
        <>
          <p className="min-w-0 flex-1 break-keep font-body text-[12px] leading-snug text-[var(--t1)]">
            원어민 음성을 재생하지 못했어요. 브라우저가 재생을 막았거나 파일을 불러오지 못했을 수 있어요.
          </p>
          <button
            type="button"
            onClick={retry}
            data-testid="librivox-retry"
            className={`inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center gap-1 rounded-full border border-[var(--bd)] px-4 font-display text-[12px] font-[600] text-[var(--t1)] transition-colors hover:bg-[var(--bg2)] ${RING}`}
          >
            <RotateCcw size={13} aria-hidden /> 다시 시도
          </button>
        </>
      )}
    </div>
    <div className="flex items-center gap-2">
      {/* 성우 — 최소화 (작게·truncate·모바일 숨김. 전체 이름은 title) */}
      <span
        className="hidden min-w-0 max-w-[100px] items-center gap-1 font-body text-[10.5px] text-[var(--t2)] sm:inline-flex"
        title={currentPart?.reader ?? audio.reader ?? '원어민 낭독'}
      >
        <Mic size={11} className="shrink-0 text-[var(--t2)]" aria-hidden />
        <span className="truncate">{currentPart?.reader ?? audio.reader ?? '원어민'}</span>
        {multiPart && (
          <span className="shrink-0 font-mono text-[9px] tabular-nums text-[var(--t2)]">
            {partIdx + 1}/{parts.length}
          </span>
        )}
      </span>

      {/* 트랜스포트 */}
      {multiPart && (
        <TransportButton
          onClick={() => goPart(partIdx - 1)}
          disabled={partIdx === 0}
          label="이전 파트"
          icon={<SkipBack size={15} aria-hidden />}
        />
      )}
      <TransportButton onClick={() => skip(-10)} label="10초 뒤로" icon={<ChevronsLeft size={17} aria-hidden />} />
      <button
        type="button"
        onClick={toggle}
        aria-label={playing ? '일시정지' : '재생'}
        // T-0483 — 보이는 원은 40 그대로, 누름 영역만 ::before 로 44
        className={`relative before:absolute before:content-[''] before:-inset-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--t1)] text-[var(--bg)] shadow-[var(--sh-ios-2)] transition-transform duration-[var(--dur-ios-fast)] hover:scale-105 active:scale-95 ${RING}`}
      >
        {playing ? <Pause size={17} aria-hidden /> : <Play size={17} className="ml-0.5" aria-hidden />}
      </button>
      <TransportButton onClick={() => skip(10)} label="10초 앞으로" icon={<ChevronsRight size={17} aria-hidden />} />
      {multiPart && (
        <TransportButton
          onClick={() => goPart(partIdx + 1)}
          disabled={partIdx >= parts.length - 1}
          label="다음 파트"
          icon={<SkipForward size={15} aria-hidden />}
        />
      )}

      {/* 시간 + seek */}
      <span className="ml-1 shrink-0 font-mono text-[10px] tabular-nums text-[var(--t2)]">
        {formatAudioTime(cur)}
        <span className="mx-0.5 text-[var(--t2)]">/</span>
        {formatAudioTime(total)}
      </span>
      <input
        type="range"
        min={0}
        max={total || 0}
        step={1}
        value={Math.min(cur, total || cur)}
        onChange={(e) => seek(Number(e.target.value))}
        aria-label="재생 위치"
        className={`audio-seek mx-1 min-w-0 flex-1 accent-[var(--p)] ${RING} rounded-full`}
      />

      {/* 속도 + LibriVox 출처 (아이콘만 — 최소화) */}
      <SpeedButton rate={rate} onClick={cycleRate} />
      <VolumeControl />
      {audio.librivoxUrl && (
        <a
          href={audio.librivoxUrl}
          target="_blank"
          rel="noreferrer"
          title="LibriVox 출처"
          aria-label="LibriVox 출처 보기"
          className={`relative before:absolute before:content-[''] before:-inset-1.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[var(--t2)] transition-colors hover:bg-[var(--bg2)] hover:text-[var(--p)] ${RING}`}
        >
          <ExternalLink size={13} aria-hidden />
        </a>
      )}
    </div>
    </div>
  )
}
