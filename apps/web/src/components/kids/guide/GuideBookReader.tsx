// apps/web/src/components/kids/guide/GuideBookReader.tsx
'use client'
// 책 재생(B1~B4) — 네 방식(듣기·같이 읽기·따라 읽기·혼자 읽기), 문장 불빛, 문장·낱말 눌러 다시 듣기, 느리게, 따라 읽기 멈춤.
// 정본: PLAY_TTS_DESIGN §12·§15·§16. 낭독이 없는 쪽은 소리를 내지 않는다 — 기기 내장 음성으로 대신 읽지 않는다.
// 지금 꺼 두는 것(학습자 보완 「지금 꺼 두는 것」): 낱말 불빛·덩이 끊기·인물 목소리는 값이 올 때까지 단추를 그리지 않는다.
// 그 자리는 문장 불빛과 「낱말마다 짚어 읽기」(낱말 클립 차례 재생 — 그 쪽 낱말 클립이 하나라도 있을 때만 단추)가 맡는다.
// 두 벌(이야기·또렷한 낭독, narration_v2)이 있으면 처음 듣기 = story, 눌러 다시 듣기·따라 읽기 = clear. 없으면 한 벌(쪽 소리)로 두 자리를 채우고 data-single-voice 로 표시.
import { rememberPage } from './reading-place'
import { Fragment, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeftRight, BookOpen, ChevronLeft, ChevronRight, Ear, ListMusic, Pilcrow, Image as PictureIcon, EyeOff, Mic, Play, Pointer, Repeat, Snail, Square, Users } from 'lucide-react'
import { pressWordClip, wordClipSrc } from '@/lib/play-content/voice'
import { pressTokens } from '@/lib/play-content/listen-read'
import { track } from '@/lib/analytics/client'
import { GUIDE_FLOW } from '@/lib/play-content/guide-flow'
import { activeSentence, defaultReadMode, echoPauseMs, sentenceWords, type SentenceTiming } from '@/lib/play-content/sentences'
import { useVoiceRecorder } from '../useVoiceRecorder'
import { SpeakCheck } from '../activities/SpeakCheck'
import type { BookReadMode, GuideReaderProps } from './guide-types'
import './guide-reader.css'
import { ReaderArt } from './ReaderArt'
import { readingParts } from '@/lib/play-content/story-meet'
import { wordsOf } from '@/lib/play-content/guide-dictation'
import { Check, CloudDownload, HardDrive, CircleCheck, CloudOff, AudioLines, Speech, ImageOff, MicOff, Pause, RotateCcw, SkipBack, SkipForward, Trash2, X } from 'lucide-react'
import { ReaderSettings, readingSpace, speakingRatio, useReaderSettings } from './ReaderSettings'
import { firstMarkedPage, ReaderHighlights, useAudioWait, useSentenceMarks } from './ReaderHighlights'
import { History, Hourglass, SlidersHorizontal } from 'lucide-react'
import { narrationSteps, pageSegments } from './reader-seek'
import { Scissors, Link2, Volume2, VolumeX } from 'lucide-react'
import { useReadingGroups } from './useReadingGroups'
import { lastIncompletePage, readerModes, type ShelfMode } from './reader-modes'
import { useListeningPlace } from './useListeningPlace'
import { ReaderPages } from './ReaderPages'

import type { NarrationStorage } from './useBookAudio'

export interface ReaderControls {
  marks?: ReturnType<typeof useSentenceMarks>
  storage?: NarrationStorage
  childId: string
  setSpeed: (speed: number) => void
  clipProgress?: () => number | null
  pausedClip?: { time: number; duration: number; seek: (seconds: number) => void }
  paused: boolean
  togglePause: () => Promise<void>
}

function AudioStorage({ state }: { state: NarrationStorage }) {
  const { phase, count, total, retry } = state
  const saved = phase === 'ready'
  const failed = phase === 'incomplete' || phase === 'unavailable'
  const label = phase === 'checking' ? '낭독 확인 중' : phase === 'saving' ? '낭독 저장 중'
    : saved ? '낭독 저장 완료' : phase === 'incomplete' ? '낭독 일부 누락' : '낭독 저장 불가'
  return <div className="reader-storage" data-phase={phase}>
    <span role="status">
      <span className="kids-sr">{label} </span>
      {saved ? <CircleCheck aria-hidden /> : failed ? <CloudOff aria-hidden /> : phase === 'saving' ? <HardDrive aria-hidden /> : <CloudDownload aria-hidden />}
      <span aria-hidden lang="en">Audio</span> {count} / {total}
    </span>
    {failed && <button type="button" onClick={retry} aria-label="책 낭독 다시 저장하기"><RotateCcw aria-hidden /></button>}
  </div>
}

// 실제 미디어 위치만 반영한다. 재생이 멈추거나 길이를 모르면 진행을 추정하지 않는다.
function ClipProgress({ read, paused, time }: { read: () => number | null; paused: boolean; time?: number }) {
  const ring = useRef<SVGCircleElement>(null)
  useEffect(() => {
    let frame = 0
    function update() {
      const value = read()
      ring.current?.setAttribute('stroke-dashoffset', String(100 - Math.round((value ?? 0) * 100)))
      if (!paused) frame = requestAnimationFrame(update)
    }
    update()
    return () => cancelAnimationFrame(frame)
  }, [read, paused, time])
  return <svg className="reader-clip-progress" viewBox="0 0 60 60" aria-hidden>
    <circle cx="30" cy="30" r="26" opacity=".15" />
    <circle ref={ring} cx="30" cy="30" r="26" pathLength="100" strokeDasharray="100" strokeDashoffset="100" />
  </svg>
}

const MODES: { mode: BookReadMode; label: string; icon: (size: number) => React.ReactNode }[] = [
  { mode: 'listen', label: '듣기', icon: size => <Ear size={size} aria-hidden /> },
  { mode: 'together', label: '같이 읽기', icon: size => <Users size={size} aria-hidden /> },
  { mode: 'echo', label: '따라 읽기', icon: size => <Mic size={size} aria-hidden /> },
  { mode: 'alone', label: '혼자 읽기', icon: size => <BookOpen size={size} aria-hidden /> },
  { mode: 'walk', label: '그림 산책', icon: size => <PictureIcon size={size} aria-hidden /> },
]

/** 추가 props: 지금 재생 중인 소리(불빛·이어 듣기용), 문장 시각(계약 판 2 자리), 도움 기록. */
export type GuideBookReaderProps = GuideReaderProps & {
  reread?: boolean
  shelfMode?: ShelfMode
  controls?: ReaderControls
  todayMode?: 'listen' | 'together' | 'alone'
  pageActivity?: (page: number) => React.ReactNode
  pageArt?: (page: number) => React.ReactNode
  playingAudio?: string | null
  /** 쪽 번호(0부터) → 문장 시각. 계약 판 2 전에는 없다 — 쪽 소리가 도는 동안 쪽 글 전체에 불이 켜진다. */
  sentenceTimings?: Record<number, SentenceTiming[]>
  position?: () => number
  onHelp?: (page: number, word: string) => void
  /**
   * 들으며 읽기(계약 판 14 §35 · 20차): 눌러 들을 모르는 낱말(원형 — 정답 아님). 오면 혼자 읽기가 아닌 방식에서 문장 단추를
   * 글(span) + 누를 낱말 단추 + 문장 끝 귀 단추로 나눈다. 낱말 소리 = word/<w>@<bookId> 클립, 없으면 그 문장 clear.
   */
  pressWords?: readonly string[]
}

/** 소리 길이(초) — 메타데이터만 읽는다. 못 읽으면 null(낱말 수로 어림). */
function useClipSeconds(src: string | null): number | null {
  const [seconds, setSeconds] = useState<number | null>(null)
  useEffect(() => {
    setSeconds(null)
    if (!src || typeof Audio === 'undefined') return
    let live = true
    try {
      const probe = new Audio()
      probe.preload = 'metadata'
      probe.onloadedmetadata = () => { if (live && Number.isFinite(probe.duration)) setSeconds(probe.duration) }
      probe.src = src
    } catch { /* 길이를 모르면 어림 */ }
    return () => { live = false }
  }, [src])
  return seconds
}

type EchoScope = 'selection' | 'page' | 'book'
type EchoStep = { page: number; index: number; until: number; scope: EchoScope }

export function GuideBookReader({ book, island, play, stop, reread = false, shelfMode, startPage = 0, onPage, onMode, onFinish, playingAudio, sentenceTimings, position, onHelp, controls, todayMode, pageArt, pageActivity, pressWords }: GuideBookReaderProps) {
  const audioMode = readerModes(book, island)
  const { place, remember } = useListeningPlace(book, controls?.childId)
  const lastIncomplete = useMemo(() => lastIncompletePage(book.pages), [book.pages])
  const resumable = place && place.page > lastIncomplete && (audioMode('listen') || audioMode('together')) ? place : null
  const [direct] = useState(() => reread && shelfMode === 'resume' ? resumable : null)
  const [markedPage] = useState(() => reread && shelfMode === 'marked' ? firstMarkedPage(book, controls?.childId) : -1)
  const search = reread && typeof shelfMode === 'object' && 'query' in shelfMode ? shelfMode : undefined
  const [initialPanel, setInitialPanel] = useState(markedPage >= 0 || !!search)
  const [toolsOpen, setToolsOpen] = useState(initialPanel)
  useEffect(() => { setInitialPanel(false) }, [])
  const preferred = direct ? (audioMode('listen') ? 'listen' : 'together')
    : search?.mode || (reread && (shelfMode === 'listen' || shelfMode === 'echo') && shelfMode) || todayMode || defaultReadMode(island)
  const [mode, setMode] = useState<BookReadMode>(audioMode(preferred) ? preferred : (['together', 'alone', 'walk'] as BookReadMode[]).find(audioMode) ?? 'alone')
  const modes = !todayMode ? MODES : MODES.filter(({ mode: next }) =>
    next === 'listen' || next === 'echo' || next === mode || (mode === 'alone' && next === 'together'))
  const [page, setPage] = useState(markedPage >= 0 ? markedPage : search?.page ?? direct?.page ?? (reread && typeof shelfMode === 'object' && 'start' in shelfMode ? Math.min(shelfMode.start, book.pages.length - 1) : undefined) ?? Math.min(Math.max(0, startPage), book.pages.length - 1))
  useEffect(() => {
    if (controls?.childId && !pageActivity) rememberPage(book, controls.childId, page)
  }, [book, controls?.childId, page, pageActivity])
  const waitForChoice = useRef(initialPanel || (reread && !direct && !!resumable && (mode === 'listen' || mode === 'together')))
  const [resumeAt, setResumeAt] = useState(direct?.sentence ?? 0)
  const localMarks = useSentenceMarks(book, controls?.marks ? undefined : controls?.childId)
  const marks = controls?.marks ?? localMarks
  const [through, setThrough] = useState(page)
  // 나눠 읽기(STEM L6): 섬의 한 번 길이를 넘는 책은 부분마다 쉬어 가는 자리
  const parts = useMemo(() => readingParts(book.pages.map(p => wordsOf(p.text).length), island), [book.pages, island])
  const [resting, setResting] = useState<number | null>(null)
  const rested = useRef(new Set<number>())
  const { prefs, change, speed } = useReaderSettings(controls?.childId)
  function updateSettings(patch: Parameters<typeof change>[0]) {
    change(patch)
    if (patch.speed && comparing !== 'mine' && (queue !== null || tapped !== null || wordAt !== null)) controls?.setSpeed(patch.speed)
  }
  const [view, setView] = useState<'both' | 'picture' | 'text'>('both')
  const [echoScope, setEchoScope] = useState<EchoScope | null>(null)
  const lastUnmatched = useMemo(() => book.pages.reduce((last, scene, i) =>
    pageSegments(scene).aligned && scene.voice?.every(line => line.clear?.url) ? last : i, -1), [book.pages])
  const [echo, setEcho] = useState<'idle' | 'listen' | 'speak' | 'done'>('idle')
  const [lit, setLit] = useState<number | null>(null)
  // 두 벌: 낱말을 짚어 한 문장 clear 를 다시 들을 때 그 문장에 불
  const [tapped, setTapped] = useState<number | null>(null)
  const current = book.pages[page]
  const voice = current?.voice?.length ? current.voice : null
  const audio = current?.audio ?? null
  /** 이 쪽에 소리가 있나(옛 쪽 소리 한 벌 또는 두 벌 문장) */
  const hasSound = !!audio || !!voice?.some(v => v.story || v.clear)
  const wholePageAudio = voice ? voice.every(v => v.story || v.clear) : !!audio
  const canContinue = page > lastIncomplete
  const partialClear = voice?.some(v => !v.clear) ?? false
  const clearSeconds = voice ? voice.reduce((n, v) => n + (v.clear?.seconds ?? 0), 0) + 0.35 * Math.max(0, voice.length - 1) : null
  const { cuts, update } = useReadingGroups(book, controls?.childId)
  const segments = useMemo(() => pageSegments(current, cuts[page]), [current, cuts, page])
  const { sentences, aligned, paragraphs } = segments
  const [expanded, setExpanded] = useState(false)
  const [byParagraph, setByParagraph] = useState(false)
  const pageSeconds = useClipSeconds(voice ? null : audio)
  const clipSeconds = voice ? clearSeconds : pageSeconds
  const recorder = useVoiceRecorder()
  const [comparing, setComparing] = useState<'model' | 'mine' | null>(null)
  const { manualTurns, extraTime } = prefs
  const [turn, setTurn] = useState<{ seconds: number | null; words: number; next: EchoStep | null; finish: () => void } | null>(null)
  useEffect(() => {
    if (!turn || manualTurns) return
    const timer = setTimeout(turn.finish, echoPauseMs(turn.seconds, turn.words, speakingRatio(extraTime)))
    return () => clearTimeout(timer)
  }, [turn, manualTurns, extraTime])
  const rate = prefs.speed
  const focusPractice = useRef(false)
  const [found, setFound] = useState<{ page: number; sentence: number } | null>(null)
  const [practice, setPractice] = useState<{ page: number; sentence: number; until?: number; throughBook?: boolean } | null>(null)
  const [selected, select] = useState(0)
  // 녹음과 비교는 재생을 멈추되, 이어갈 위치만 기억한다. 이전 타이머나 녹음 주소는 재사용하지 않는다.
  const [afterTake, setAfterTake] = useState<EchoStep | null>(null)
  useEffect(() => { setAfterTake(null) }, [mode, page, selected])
  const [range, setRange] = useState<{ from: number; to: number; pending: boolean } | null>(null)
  const rangeToggle = useRef<HTMLButtonElement>(null)
  const rangeText = useRef<HTMLElement>(null)
  const canRepeat = aligned && !!voice?.some(v => v.clear?.url)
  const picking = !!range
  useEffect(() => {
    if (picking) rangeText.current?.querySelector<HTMLButtonElement>(canRepeat ? '[aria-pressed=true]' : '.reader-split')?.focus()
  }, [picking, canRepeat])
  const pageWords = useMemo(() => sentences.flatMap(sentence => sentenceWords(sentence)), [sentences])
  const wordClips = useMemo(() => pageWords.map(word => wordClipSrc(`word/${word.toLowerCase().replace(/[^a-z']/g, '')}`)), [pageWords])
  const canWalkWords = wordClips.some(Boolean)
  const [wordAt, setWordAt] = useState<number | null>(null)
  const [queue, setQueue] = useState<number | null>(null)
  const pageRun = useRef<{ through: boolean } | null>(null)
  const waitingAudio = useAudioWait(playingAudio === null && (queue !== null || wordAt !== null || tapped !== null))
  const [continuous, setContinuous] = useState(!!direct)
  const generation = useRef(0)
  const [failed, setFailed] = useState(false)
  const [retryClip, setRetryClip] = useState<{ index: number; run: () => void; scope?: EchoScope } | null>(null)
  function interrupt() {
    setFound(null)
    generation.current++
    stop()
    setTurn(null)
    setQueue(null)
    setComparing(null)
    setTapped(null)
    setEchoScope(null)
    setEcho('idle')
    setFailed(false)
    setRetryClip(null)
    setWordAt(null)
    pageRun.current = null
    setContinuous(false)
  }

  // 실제 종료만 다음 클립을 연다. 취소 뒤 늦게 온 재생 결과는 무시한다.
  function sequence(items: { url: string; index: number; source?: 'mine' | 'model' }[], kind: 'word' | 'voice', done?: () => void, run?: { through: boolean }, scope?: EchoScope) {
    interrupt()
    if (scope) { setEcho('listen'); setEchoScope(scope) }
    const id = generation.current
    pageRun.current = run ?? null
    setContinuous(!!run?.through)
    function advance(i: number) {
      if (id !== generation.current) return
      const item = items[i]
      if (!item) {
        setComparing(null)
        setQueue(null)
        setWordAt(null)
        setContinuous(false)
        pageRun.current = null
        if (items.length) done?.()
        return
      }
      if (kind === 'word') setWordAt(item.index)
      else {
        setQueue(item.index)
        // 듣던 문장을 따라 읽기·구간 선택으로 가져간다. 녹음 비교 중에는 대상을 바꾸지 않는다.
        if (aligned && mode !== 'echo' && item.index >= 0) select(item.index)
      }
      if (run?.through) remember({ page, sentence: Math.max(0, item.index) })
      setComparing(item.source ?? null)
      play(item.url, { get rate() { return item.source === 'mine' ? 1 : speed.current }, onEnd(ok) {
        if (id !== generation.current) return
        if (!ok && kind !== 'word') {
          interrupt()
          setFailed(true)
          // 녹음 비교에는 내 목소리의 임시 주소가 들어 있다. 기존 비교 버튼으로만 다시 듣는다.
          if (!item.source) setRetryClip({ index: item.index, scope, run: () => sequence(items.slice(i), kind, done, run, scope) })
          return
        }
        advance(i + 1)
      } })
    }
    advance(0)
  }
  function clips(clear: boolean, start = 0, end = voice?.length ?? 0) {
    if (!voice) return audio ? [{ url: audio, index: -1 }] : []
    const items = voice.flatMap((v, index) => {
      const url = clear ? v.clear?.url : v.story?.url ?? v.clear?.url
      return index >= start && index < end && url ? [{ url, index }] : []
    })
    // 중간 문장이 빠진 쪽·문단을 이어 붙이지 않는다. 온전한 한 문장은 따로 들을 수 있다.
    return items.length === end - start ? items : []
  }
  function playPage(all = false, start = 0) {
    waitForChoice.current = false
    const list = clips(false, start)
    if (!list.length) { interrupt(); setFailed(true); return }
    const run = { through: all }
    sequence(list, 'voice', () => {
      if (!run.through) return
      if (page + 1 < book.pages.length) {
        remember({ page: page + 1, sentence: 0 })
        go(page + 1, true)
      } else remember(null)
    }, run)
  }
  function toggleContinuous() {
    if (continuous) { interrupt(); return }
    // 쪽 낭독의 다음 동작만 바꾼다. 낱말·구간·비교 재생은 책 낭독에 섞지 않는다.
    if (pageRun.current && queue !== null) {
      pageRun.current.through = true
      setContinuous(true)
      remember({ page, sentence: Math.max(0, queue) })
      if (controls?.paused) void controls.togglePause()
    } else playPage(true)
  }
  function playClear() {
    sequence(aligned ? clips(true, selected, selected + 1) : clips(true), 'voice')
  }
  function toggleRange() {
    interrupt()
    if (range) {
      setRange(null)
      rangeToggle.current?.focus()
      return
    }
    if (!canRepeat && segments.editable) {
      setRange({ from: 0, to: 0, pending: false })
      return
    }
    if (!voice) return
    const first = voice[selected]?.clear ? selected : voice.findIndex(v => v.clear)
    if (first < 0) return
    setRange({ from: first, to: first, pending: false })
  }
  function pickBoundary(i: number) {
    interrupt()
    if (!range?.pending) setRange({ from: i, to: i, pending: true })
    else setRange({ from: Math.min(range.from, i), to: Math.max(range.from, i), pending: false })
  }
  const passage = range && canRepeat ? clips(true, range.from, range.to + 1) : []
  function repeatPassage(times: number) {
    if (!range || !passage.length) return
    if (mode === 'alone') onHelp?.(page, sentenceWords(sentences[range.from])[0])
    setRange({ ...range, pending: false })
    sequence(Array.from({ length: times }, () => passage).flat(), 'voice')
  }
  function playParagraph(from: number, to: number) {
    const list = clips(mode === 'alone' || mode === 'echo', from, to)
    if (!aligned || !list.length) return
    if (mode === 'alone') onHelp?.(page, sentenceWords(sentences[from])[0])
    select(from)
    sequence(list, 'voice')
  }
  useEffect(() => { onMode?.(mode) }, [mode, onMode])
  useEffect(() => {
    const session = generation
    const hide = () => { if (document.visibilityState === 'hidden') interrupt() }
    document.addEventListener('visibilitychange', hide)
    return () => {
      document.removeEventListener('visibilitychange', hide)
      session.current++
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  useEffect(() => {
    setThrough(prev => Math.max(prev, page))
    select(0)
  }, [page])
  useEffect(() => { onPage?.(page) }, [page, onPage])
  useEffect(() => {
    if (waitForChoice.current || found?.page === page) return
    const start = resumeAt
    setResumeAt(0)
    if (mode === 'listen' || (mode === 'together' && (wholePageAudio || continuous) && (!todayMode || continuous))) playPage(continuous, start)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, mode])
  // 문장 불빛: 쪽 소리가 도는 동안. 시각이 없으면 쪽 전체(-1).
  useEffect(() => {
    // 두 벌: 지금 도는 문장에 불(화면 문장 수와 꾸러미 문장 수가 같을 때만 문장 단위, 아니면 쪽 전체)
    if (voice) { setLit(queue !== null ? (aligned ? queue : -1) : tapped !== null && playingAudio ? tapped : null); return }
    if (!audio || playingAudio !== audio) { setLit(null); return }
    const timings = sentenceTimings?.[page]
    if (!timings || !position) { setLit(-1); return }
    let frame = 0
    const tick = () => { setLit(activeSentence(timings, position())); frame = requestAnimationFrame(tick) }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [audio, playingAudio, page, sentenceTimings, position, queue, voice, aligned, tapped])

  function go(next: number, auto = false) {
    interrupt()
    setRange(null)
    recorder.cancel()
    if (next >= book.pages.length) { onFinish(); return }
    waitForChoice.current = false
    setContinuous(auto)
    // 나눠 읽기: 앞으로 넘겨 새 부분에 들어서면 쉬어 가는 자리를 한 번 보여 준다
    if (next > page && parts.includes(next) && !rested.current.has(next)) { rested.current.add(next); setResting(next); return }
    setPage(Math.max(0, next))
  }
  function choose(next: BookReadMode) { if (!audioMode(next) || mode === next) return; waitForChoice.current = false; interrupt(); setRange(null); recorder.cancel(); setMode(next) }
  /** 문장·낱말 누르기 = 또렷한 낭독 자리(지금은 쪽 소리 한 벌). 혼자 읽기에서는 도움으로 기록. */
  function tapText(word: string, sentence: number) {
    if (mode === 'alone') onHelp?.(page, word)
    // 눌러 다시 듣기 = 또렷한 낭독(clear)만. 문장이 맞물리면 그 문장, 아니면 쪽 전체 clear. clear 가 없으면 소리 없음.
    if (mode === 'echo' && (capturing || (aligned && sentence !== selected))) recorder.cancel()
    if (aligned && voice) {
      select(sentence)
      const clip = voice[sentence].clear
      if (!clip) { interrupt(); return }
      const retry = () => {
        interrupt()
        const id = generation.current
        setTapped(sentence)
        play(clip.url, { get rate() { return speed.current }, onEnd(ok) {
          if (generation.current !== id) return
          setTapped(null)
          if (!ok) { setFailed(true); setRetryClip({ index: sentence, run: retry }) }
        } })
      }
      retry()
    } else sequence(clips(true), 'voice')
  }
  /**
   * 들으며 읽기 낱말 누름 — 낱말 클립: 그 책 판(word/<w>@<bookId>) → 공용 낱말 색인(voice-g1-words.json, word/<쓰인 꼴> → word/<기본형>, 28차).
   * 없으면 그 문장 clear 를 그 낱말에 불을 켜고 튼다. 앞 소리는 sequence 가 끊는다.
   */
  function pressWord(lemma: string, surface: string, sentence: number, index: number) {
    track({ name: 'kids_action', props: { action: 'read_aloud_replay', activity: 'listen-read' } })
    const url = pressWordClip(lemma, surface, book.id, wordClipSrc) ?? (aligned && voice ? voice[sentence]?.clear?.url : null)
    if (url) sequence([{ url, index }], 'word')
    else tapText(surface, sentence)
  }
  const target = aligned ? sentences[selected] ?? '' : current?.text ?? ''
  const model = aligned ? voice?.[selected]?.clear?.url : voice ? null : audio
  function advanceEcho(next: EchoStep) {
    if (next.page === page) startEcho(next.index, next.until, next.scope)
    else {
      go(next.page)
      setPractice({ page: next.page, sentence: 0, throughBook: true })
    }
  }
  function startEcho(index: number, until = index + 1, scope: EchoScope = 'selection') {
    const list = aligned ? clips(true, index, index + 1) : clips(true)
    if (!list.length) return
    if (scope !== 'selection' || until > index + 1) setAfterTake(null)
    if (aligned) select(index)
    const duration = aligned ? voice?.[index]?.clear?.seconds ?? null : clipSeconds
    const words = sentenceWords(aligned ? sentences[index] : target).length
    sequence(list, 'voice', () => {
      const id = generation.current
      setEcho('speak')
      const next: EchoStep | null = index + 1 < until ? { page, index: index + 1, until, scope }
        : scope === 'book' && page + 1 < book.pages.length
          ? { page: page + 1, index: 0, until: pageSegments(book.pages[page + 1]).sentences.length, scope } : null
      const finish = () => {
        if (generation.current !== id) return
        generation.current++
        setTurn(null)
        if (next) advanceEcho(next)
        else { setEchoScope(null); setEcho('done') }
      }
      setTurn({ seconds: duration, words, next, finish })
    }, undefined, scope)
  }

  // 쪽을 옮긴 뒤 새 본문의 clear를 사용한다. 쉬어 가는 화면에서는 이어 읽기를 기다린다.
  useEffect(() => {
    if (!practice || resting !== null || page !== practice.page || mode !== 'echo') return
    setPractice(null)
    if (practice.throughBook) startEcho(0, sentences.length, 'book')
    else {
      focusPractice.current = true
      startEcho(practice.sentence, practice.until)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [practice, resting, page, mode])
  useEffect(() => {
    if (focusPractice.current && mode === 'echo' && echo === 'listen') {
      focusPractice.current = false
      rangeText.current?.querySelector<HTMLButtonElement>('[data-selected] button')?.focus({ preventScroll: true })
    }
  }, [mode, echo, selected])
  const hideText = mode === 'listen' && view === 'picture'
  const visibleText = !hideText && mode !== 'walk' && sentences.length > 0
  const textOnly = visibleText && view === 'text'
  const focused = !picking && prefs.focus && visibleText && sentences.length > 1
  let offset = 0
  const starts = sentences.map(sentence => { const start = offset; offset += sentenceWords(sentence).length; return start })
  const wordSentence = wordAt === null ? -1 : starts.reduce((last, start, i) => start <= wordAt ? i : last, -1)
  const active = wordSentence >= 0 ? wordSentence : lit !== null && lit >= 0 ? lit : selected
  const focusAt = Math.min(active, sentences.length - 1)
  useEffect(() => {
    if (mode !== 'echo' && (focused || prefs.groupFocus) && focusAt >= 0 && (wordSentence >= 0 || (lit !== null && lit >= 0))) select(focusAt)
  }, [mode, focused, prefs.groupFocus, focusAt, wordSentence, lit])
  useEffect(() => {
    if (!found || found.page !== page || resting !== null) return
    select(found.sentence)
    const target = rangeText.current?.querySelector<HTMLElement>('[data-found]')
    target?.focus({ preventScroll: true })
    target?.scrollIntoView?.({ block: 'center' })
  }, [found, page, resting, focusAt])
  // 세로 배치에서는 본문과 기본 재생 버튼이 쓸 공간을 먼저 남긴다.
  useLayoutEffect(() => {
    const text = rangeText.current
    const reader = text?.closest<HTMLElement>('.guide-reader')
    const flow = reader?.closest<HTMLElement>('.play-guide-flow')
    const primary = reader?.querySelector<HTMLElement>('.reader-primary')
    const art = reader?.querySelector<HTMLElement>('.guide-reader-page > .reader-art')
    if (!text || !flow || !reader || !primary || !art || picking || typeof ResizeObserver === 'undefined') return
    const fit = () => {
      // 가운데 놓은 짧은 쪽의 여백은 그림이 쓸 수 있는 높이에서 빼지 않는다.
      const inset = expanded ? parseFloat(getComputedStyle(reader).marginTop) || 0 : 0
      const top = art.getBoundingClientRect().top - flow.getBoundingClientRect().top + flow.scrollTop - inset
      const below = primary.getBoundingClientRect().bottom - art.getBoundingClientRect().bottom
      const available = Math.floor(flow.clientHeight - top - below - 8)
      // 탐험의 다음 쪽부터는 안내와 메뉴가 위로 넘어가면 그 자리도 삽화에 쓴다.
      const fromPicture = Math.floor(flow.clientHeight - 84 - below - 2)
      const story = !expanded && page > 0 && flow.classList.contains('stem-story') && available < 108
      // 한 화면에 들어가지 않는 긴 글은 그림을 더 줄이지 않고 스크롤한다.
      const height = story && fromPicture >= 76 ? fromPicture : Math.max(108, available)
      art.style.setProperty('--reader-art-space', height + 'px')
    }
    fit()
    const observer = new ResizeObserver(fit)
    for (const element of [flow, primary, text]) observer.observe(element)
    const header = reader.querySelector('.reader-header')
    if (header) observer.observe(header)
    return () => {
      observer.disconnect()
      art.style.removeProperty('--reader-art-space')
    }
  }, [page, mode, resting, visibleText, textOnly, picking, expanded, prefs.groupFocus, continuous, paragraphs.length])
  // 연속 듣기 중 긴 본문과 늦게 뜨는 삽화가 현재 문장을 밀어낼 때만 읽기 영역을 옮긴다.
  useEffect(() => {
    const text = rangeText.current
    const flow = text?.closest<HTMLElement>('.play-guide-flow')
    if (!text || !flow || (lit === null && wordAt === null && !(picking && queue !== null))) return
    const reveal = () => {
      const line = text.querySelector<HTMLElement>('[data-word-lit], [data-lit]') ?? (lit === -1 ? text : null)
      if (!line) return
      const words = Array.from(line.querySelectorAll('button'))
      const first = (words[0] ?? line).getBoundingClientRect()
      const last = (words.at(-1) ?? line).getBoundingClientRect()
      const bounds = flow.getBoundingClientRect()
      const top = bounds.top + 84, bottom = bounds.bottom - 12
      if (bottom <= top) return
      // 아래 도구를 누르며 가려진 읽기 방식도 현재 문장과 함께 들어갈 때 복원한다.
      const reader = text.closest('.guide-reader')
      const modes = reader?.querySelector('.guide-reader-mode')?.getBoundingClientRect()
      // 탐험에서 긴 쪽을 펼쳤다면 읽기 방식 메뉴 때문에 본문과 쪽 넘기기가 밀리지 않게 한다.
      const end = flow.classList.contains('stem-story') ? reader?.querySelector('.reader-primary')?.getBoundingClientRect().bottom : undefined
      if (modes?.height && modes.top < top && Math.max(last.bottom, end ?? 0) - modes.top <= bottom - top) {
        flow.scrollTop += modes.top - top
        return
      }
      const pictureTop = text.parentElement?.getBoundingClientRect().top
      // 아래쪽에서 재생을 눌러 삽화가 가려졌다면, 그림과 문장이 함께 들어갈 때만 둘 다 보인다.
      if (pictureTop !== undefined && pictureTop < top && last.bottom - pictureTop <= bottom - top) flow.scrollTop += pictureTop - top
      else if (first.top < top || last.bottom - first.top > bottom - top) flow.scrollTop += first.top - top
      else if (last.bottom > bottom) flow.scrollTop += last.bottom - bottom
    }
    reveal()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(reveal)
    observer.observe(text.parentElement ?? text)
    observer.observe(flow)
    return () => observer.disconnect()
  }, [page, lit, queue, wordAt, picking, visibleText, textOnly, prefs.size, prefs.letters, prefs.words, prefs.lines, prefs.font, expanded])
  if (!current) return null
  // 쪽 단위 음성에는 문장 경계가 없다. 전체 글을 보여 주고, 정지 후 문장 탐색을 다시 연다.
  const wholePagePlaying = queue !== null && !aligned && (!!voice || !audio || !sentenceTimings?.[page]?.length || !position)
  const single = focused && !wholePagePlaying
  // 읽는 중인 문장을 기준으로 원문 문단 또는 직접 정한 구간 하나만 표시한다.
  const groupIndex = prefs.groupFocus && !picking && visibleText && !wholePagePlaying
    ? paragraphs.findIndex(({ from, to }) => from <= focusAt && focusAt < to) : -1
  const group = paragraphs[groupIndex]
  // 한 문장만 크게 읽을 때도 사용자가 고른 글자 배율을 유지한다.
  const oneVisible = single || sentences.length === 1
  const minFont = expanded && mode !== 'alone' && oneVisible ? 30 : 24
  function moveSentence(i: number) {
    interrupt()
    recorder.cancel()
    select(i)
  }
  // 인식기 확인은 쪽 마지막 낱말 하나로(채점 아님 — 들으면 표시만)
  const checkWord = sentenceWords(target).map(w => w.replace(/[^A-Za-z']/g, '')).filter(Boolean).at(-1) ?? ''
  const recording = recorder.status === 'recording'
  const waiting = recorder.status === 'requesting' || recorder.status === 'finalizing'
  const capturing = recording || waiting
  const take = capturing ? null : recorder.recording
  const resumeEcho = mode === 'echo' && !capturing && !echoScope ? afterTake : null
  const nextLine = resumeEcho && book.pages[resumeEcho.page]?.voice?.[resumeEcho.index]?.text
  function compare(source: 'model' | 'mine' | 'both') {
    if (!take) return
    const index = aligned ? selected : -1
    sequence([
      ...(source !== 'mine' && model ? [{ url: model, index, source: 'model' as const }] : []),
      ...(source !== 'model' ? [{ url: take, index, source: 'mine' as const }] : []),
    ], 'voice')
  }
  if (resting !== null) {
    const part = parts.indexOf(resting) + 1
    return <section className="guide-reader guide-reader-rest" aria-label="쉬어 가기" data-part={part}>
      <p className="kids-sr" role="status">{parts.length}부분 중 {part - 1}부분을 읽었어. 여기서 쉬었다 가도 돼.</p>
      {<p className="guide-reader-parts" aria-hidden>{Array.from({ length: parts.length }, (_, i) => <span key={i} data-done={i < part - 1 || undefined} />)}</p>}
      <button type="button" className="guide-next" aria-label="이어 읽기" onClick={() => { setPage(resting); setResting(null) }}><ChevronRight size={36} aria-hidden /></button>
    </section>
  }
  const steps = continuous ? narrationSteps(book.pages, page, Math.max(0, queue ?? 0), byParagraph, segments, cuts[page - 1]) : null
  const previous = steps?.previous && steps.previous.page > lastIncomplete ? steps.previous : null
  function seek(target: { page: number; sentence: number } | null) {
    if (!target) return
    if (target.page === page) playPage(true, target.sentence)
    else {
      setResumeAt(target.sentence)
      go(target.page, true)
    }
  }
  const canEcho = aligned && audioMode('echo')
  function moveGroup(direction: -1 | 1) {
    const next = paragraphs[groupIndex + direction]
    if (group && next && !capturing && !take) moveSentence(next.from)
  }
  function practicePassage(from: number, until: number) {
    if (!canEcho || capturing || take || !clips(true, from, until).length) return
    interrupt()
    setRange(null)
    setMode('echo')
    setPractice({ page, sentence: from, until })
  }
  const canPlayParagraph = aligned && hasSound && (mode === 'listen' || mode === 'together' || mode === 'alone')
  const selectedBlock = paragraphs.find(({ from, to }) => selected >= from && selected < to)
  const positionLabel = <>{page + 1} / {book.pages.length}
    <span aria-hidden><i style={{ width: ((page + 1) / book.pages.length * 100) + '%' }} /></span>
  </>
  function offersQuickEcho(s: number) {
    return expanded && mode !== 'alone' && canEcho && !!voice?.[s]?.clear?.url && !take && !capturing
  }
  function quickEchoButton(s: number) {
    const practicing = echoScope === 'selection' && selected === s
    return <button type="button" className="reader-quick-echo" data-turn={practicing && turn ? true : undefined}
      aria-label={`${s + 1}번째 문장 ${practicing ? turn ? '다 말했어요' : '따라 말하기 멈추기' : '듣고 따라 말하기'}`}
      onClick={() => {
        if (!practicing) startEcho(s)
        else if (turn) turn.finish()
        else interrupt()
      }}>
      {practicing ? turn ? <Check size={30} aria-hidden /> : <Square size={22} fill="currentColor" aria-hidden /> : <Speech size={30} aria-hidden />}
    </button>
  }
  function renderSentence(sentence: string, s: number) {
    const playable = voice ? (aligned ? !!voice[s].clear : !partialClear) : !!audio
    const quickEcho = offersQuickEcho(s)
    const practicing = quickEcho && echoScope === 'selection' && selected === s
    const match = found?.page === page && found.sentence === s
    const hint = <>
      {aligned && retryClip?.index === s && <VolumeX aria-hidden size={24} />}
      {partialClear && aligned && retryClip?.index !== s && (playable ? <Volume2 className="reader-voice-hint" size={22} aria-hidden /> : <VolumeX className="reader-voice-hint" size={22} aria-hidden />)}
    </>
    return <span key={s} className="guide-reader-sentence" data-quick-echo={quickEcho && !oneVisible || undefined} data-speaking={practicing && turn ? true : undefined} data-interrupted={aligned && retryClip?.index === s || undefined} data-found={match || undefined} tabIndex={match ? -1 : undefined} data-marked={marks.ids.has(page + '-' + s) || undefined} data-selected={mode === 'echo' && aligned && selected === s || undefined} data-lit={lit === s || undefined}>
      {mode !== 'alone' && pressWords?.length ? <span className="reader-prose reader-prose-press">
        {hint}
        {pressTokens(sentence, pressWords).map((token, w) => <Fragment key={w}>
          {w > 0 && ' '}
          {token.press
            ? <button type="button" className="guide-reader-press" data-word-lit={wordAt === starts[s] + w || undefined}
              aria-label={`${token.text.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '') || token.text} 들어 보기`}
              onClick={() => pressWord(token.press!, token.text, s, starts[s] + w)}>{token.text}<Ear className="guide-reader-press-ear" size={16} aria-hidden /></button>
            : <span data-word-lit={wordAt === starts[s] + w || undefined}>{token.text}</span>}
        </Fragment>)}{' '}
        <button type="button" className="guide-reader-sentence-ear" disabled={!playable}
          aria-label={playable ? sentence + (aligned ? ' 다시 듣기' : ' 이 쪽 다시 듣기') : sentence}
          onClick={() => tapText(sentence, s)}><Ear size={26} aria-hidden /></button>
      </span> : mode !== 'alone' ? <button type="button" className="reader-prose" disabled={!playable}
        aria-label={playable ? sentence + (aligned ? ' 다시 듣기' : ' 이 쪽 다시 듣기') : sentence}
        onClick={() => tapText(sentence, s)}>
        {hint}
        {sentenceWords(sentence).map((word, w) => <Fragment key={w}>
          {w > 0 && ' '}<span data-word-lit={wordAt === starts[s] + w || undefined}>{word}</span>
        </Fragment>)}
      </button> : <>{hint}
        {sentenceWords(sentence).map((word, w) => <Fragment key={w}>
          {w > 0 && ' '}
          <button type="button" data-word-lit={wordAt === starts[s] + w || undefined} className="guide-reader-word" onClick={() => tapText(word, s)} disabled={!playable} aria-label={playable ? `${word} 다시 듣기` : word}>{word}</button>
        </Fragment>)}{' '}</>}
      {quickEcho && !oneVisible && quickEchoButton(s)}
    </span>
  }
  function expandReader(open: boolean) {
    if (!open && (echoScope === 'selection' || retryClip?.scope === 'selection')) interrupt()
    setExpanded(open)
  }
  return <section className="guide-reader" data-tools={toolsOpen || picking || initialPanel || undefined} data-parts={parts.length > 1 ? parts.length : undefined} data-mode={mode} data-single-voice={book.twoVoice ? undefined : 'true'} data-narration-missing={book.narrationMissing || undefined} aria-label={`${book.title} 읽기`}
    data-expanded={expanded || undefined} data-paper={prefs.paper} data-typeface={prefs.font} data-night={prefs.paper === 'night' || undefined} style={readingSpace(prefs)} data-spaced={prefs.words > 0 || undefined} data-focus={single || undefined}
    onKeyDown={e => {
      if (expanded && e.key === 'Escape') {
        e.preventDefault()
        e.stopPropagation()
        expandReader(false)
        e.currentTarget.querySelector<HTMLButtonElement>('.reader-settings>button')?.focus()
      }
      if (range && e.key === 'Escape' && !e.isPropagationStopped()) { e.stopPropagation(); toggleRange() }
    }}>
    <header className="folio-title"><strong lang="en">{book.title}</strong><button type="button" className="folio-tools" aria-expanded={toolsOpen || picking || !!initialPanel}
      onClick={() => { if (picking) toggleRange(); setToolsOpen(!toolsOpen && !picking) }}>
      <SlidersHorizontal size={22} aria-hidden />{toolsOpen || picking ? 'Close tools' : 'Tools'}
    </button></header>
    {(queue !== null || wordAt !== null || (tapped !== null && (playingAudio || waitingAudio)) || echo === 'speak') ? <div className="reader-transport" role="group" aria-label="낭독 조절">
      {turn && <button type="button" className="reader-speak-turn" aria-label="말할 때마다 기다리기"
        aria-pressed={manualTurns} onClick={() => updateSettings({ manualTurns: !manualTurns })}>
        <Speech size={28} aria-hidden />
        {manualTurns ? <Play size={18} aria-hidden /> : <Pause size={18} aria-hidden />}
      </button>}
      {controls && echo !== 'speak' && <button type="button" disabled={!playingAudio} aria-label={waitingAudio ? '소리 준비 중' : controls.paused ? '이어서 듣기' : '일시 정지'} onClick={() => void controls.togglePause()}>
        {playingAudio && controls.clipProgress && <ClipProgress read={controls.clipProgress} paused={controls.paused} time={controls.pausedClip?.time} />}
        {waitingAudio ? <Hourglass size={28} aria-hidden /> : controls.paused ? <Play size={32} aria-hidden /> : <Pause size={32} aria-hidden />}
      </button>}
      <button type="button" aria-label="재생 멈추기" onClick={interrupt}><Square size={26} fill="currentColor" aria-hidden /></button>
      {turn && <button type="button" className="reader-turn-done" aria-label="다 말했어요" onClick={turn.finish}>
        <Check size={34} aria-hidden />
      </button>}
      {controls && echo !== 'speak' && comparing !== 'mine' && <button type="button" className="reader-rate"
        aria-label={rate === 1 ? '낭독 속도 1배, 느리게 듣기' : `낭독 속도 ${rate}배, 기본 속도로 돌아가기`}
        data-adjusted={rate !== 1 || undefined} onClick={() => updateSettings({ speed: rate === 1 ? GUIDE_FLOW.slowRate : 1 })}>
        {rate}×
      </button>}
    </div> :
    retryClip ? <div className="reader-transport" role="group" aria-label="낭독 복구">
      <button type="button" className="reader-retry" aria-label="끊긴 소리부터 다시 듣기" onClick={retryClip.run}>
        <VolumeX size={22} aria-hidden /><RotateCcw size={24} aria-hidden />
      </button>
      <button type="button" aria-label="다시 듣기 닫기" onClick={interrupt}><X aria-hidden /></button>
    </div> :
    reread && place && resumable && !continuous && !range && (mode === 'listen' || mode === 'together') && audioMode(mode) ? <div className="reader-transport">
      <button type="button" className="reader-resume" aria-label={`듣던 곳부터 끝까지 듣기, ${place.page + 1}쪽 ${place.sentence + 1}번째 문장`}
        onClick={() => seek(place)}>
        <History aria-hidden /><Play aria-hidden size={20} />{place.page + 1} · {place.sentence + 1}
      </button></div> : null}
    <div className="reader-header">
    <div className="guide-reader-modes" role="radiogroup" aria-label="읽는 방식">
      {modes.map(item => {
        const ok = audioMode(item.mode)
        return <button key={item.mode} type="button" role="radio" aria-checked={mode === item.mode} disabled={!ok} data-unavailable={!ok || undefined} className="guide-reader-mode" onClick={() => { choose(item.mode); setToolsOpen(false) }} aria-label={ok ? item.label : `${item.label} — 아직 소리가 없어요`}>
          {item.icon(30)}<span className="folio-label" aria-hidden>{({ listen: 'Listen', together: 'Together', echo: 'Read aloud', alone: 'Read', walk: 'Pictures' })[item.mode]}</span>
        </button>
      })}
    </div>
    <ReaderSettings expanded={expanded} expand={expanded || (!picking && visibleText && mode !== 'echo') ? expandReader : undefined}
      pausedClip={playingAudio && (queue !== null || tapped !== null) && mode !== 'echo' ? controls?.pausedClip : undefined}
      groupUnit={paragraphs.length ? segments.unit : undefined} prefs={prefs} change={updateSettings} text={visibleText} sentence={sentences[focusAt] ?? ''} audio={hasSound} echo={audioMode('echo')} />
    </div>
    <figure className="guide-reader-page" data-text-only={textOnly || undefined}>
      {!textOnly && (pageArt?.(page) ?? <ReaderArt key={page} src={current.image} nextSrc={book.pages[page + 1]?.image} alt={current.imageAlt} className="guide-reader-picture"
        disabled={capturing} onOpen={() => {
          if (controls && playingAudio && (queue !== null || tapped !== null) && mode !== 'echo') {
            if (!controls.paused) void controls.togglePause()
          } else interrupt()
        }} />)}
      {mode === 'walk' && <p className="guide-reader-walk" role="note" aria-label="그림에서 무엇이 보여? 손가락으로 짚으며 말해 봐."><Pointer size={40} aria-hidden /></p>}
      {visibleText && <figcaption ref={rangeText} className="guide-reader-text" lang="en" data-lit={lit === -1 || undefined} style={{ fontSize: `calc(clamp(${minFont}px, 3vw, 34px) * ${prefs.size})` }}>
        {range ? <div className="reader-range" role="group" aria-label={canRepeat ? '되풀이할 문장 고르기' : '읽을 구간 나누기'}>
          {sentences.map((sentence, i) => {
            const split = segments.boundaries.includes(i)
            return <div key={i} className="reader-range-line" data-break={split || undefined}>
              {!canRepeat ? <span className="reader-split-text">{sentence}</span> :
              <button type="button" disabled={!voice?.[i].clear}
                aria-pressed={i >= range.from && i <= range.to} data-lit={queue === i || undefined}
                onClick={() => pickBoundary(i)}>
                <span>{i + 1}</span>{sentence}
              </button>}
              {segments.editable && i > 0 && <button type="button" className="reader-split"
                aria-label={`${i + 1}번째 문장 앞에서 ${split ? '구간 합치기' : '구간 나누기'}`}
                onClick={() => {
                  interrupt()
                  update(page, split ? segments.boundaries.filter(n => n !== i) : [...segments.boundaries, i])
                }}>
                {split ? <Link2 size={26} aria-hidden /> : <Scissors size={26} aria-hidden />}
              </button>}
            </div>
          })}
        </div> : single ? renderSentence(sentences[focusAt], focusAt)
          : group ? sentences.slice(group.from, group.to).map((sentence, i) => renderSentence(sentence, group.from + i))
          : paragraphs.length ? paragraphs.map(({ from, to }, i) =>
          <p key={from} className="reader-paragraph" data-active={active >= from && active < to && (wordSentence >= 0 || echo === 'speak' || (lit !== null && lit >= 0)) || undefined}>
            {canPlayParagraph && <button type="button" className="reader-paragraph-play" aria-label={`${i + 1}번째 ${segments.unit} 듣기`}
              disabled={!clips(mode === 'alone', from, to).length} onClick={() => playParagraph(from, to)}>
              <Play size={22} aria-hidden fill="currentColor" />{i + 1}
            </button>}
            {mode === 'echo' && canEcho && <button type="button" className="reader-paragraph-play"
              aria-label={`${i + 1}번째 ${segments.unit} 듣고 따라 말하기`} disabled={capturing || !!take || !clips(true, from, to).length}
              onClick={() => practicePassage(from, to)}><Speech size={24} aria-hidden />{i + 1}</button>}
            {sentences.slice(from, to).map((sentence, index) => renderSentence(sentence, from + index))}
          </p>) : sentences.map(renderSentence)}
      </figcaption>}
    </figure>
    {!expanded && !capturing && !picking && pageActivity?.(page)}
    <div className="reader-deck">
    {steps && <div className="reader-focus-nav reader-seek" role="group" aria-label="연속 듣기 이동"
      onKeyDown={event => {
        if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return
        event.preventDefault()
        seek(event.key === 'ArrowLeft' ? previous : steps.next)
      }}>
      <button type="button" aria-disabled={!previous} aria-label={`이전 ${steps.unit}부터 계속 듣기`} onClick={() => seek(previous)}><SkipBack aria-hidden /></button>
      {aligned && paragraphs.length > 0 ? <button type="button" aria-label={`${segments.unit} 단위로 이동`} aria-pressed={steps.grouped} onClick={() => setByParagraph(v => !v)}>
        {steps.grouped ? <Pilcrow aria-hidden /> : <AudioLines aria-hidden />}{steps.position + 1} / {steps.count}
      </button> : <output aria-label={`현재 ${steps.unit}`}>{steps.position + 1} / {steps.count}</output>}
      <button type="button" aria-disabled={!steps.next} aria-label={`다음 ${steps.unit}부터 계속 듣기`} onClick={() => seek(steps.next)}><SkipForward aria-hidden /></button>
    </div>}
    {!steps && group && <div className="reader-focus-nav reader-group-nav" role="group" aria-label={`${segments.unit} 연습`}
      onKeyDown={event => {
        if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return
        event.preventDefault()
        moveGroup(event.key === 'ArrowLeft' ? -1 : 1)
      }}>
      <button type="button" aria-disabled={groupIndex === 0 || capturing || !!take} aria-label={`이전 ${segments.unit}`}
        onClick={() => moveGroup(-1)}><SkipBack aria-hidden /></button>
      {aligned && hasSound ? <button type="button" className="reader-group-listen" aria-label={`${groupIndex + 1}번째 ${segments.unit} 듣기`}
        disabled={capturing || !!take || !clips(mode === 'alone' || mode === 'echo', group.from, group.to).length}
        onClick={() => playParagraph(group.from, group.to)}>
        <Play size={20} fill="currentColor" aria-hidden />{groupIndex + 1} / {paragraphs.length}
      </button> : <output aria-live="polite" aria-label={`현재 ${segments.unit}`}>{groupIndex + 1} / {paragraphs.length}</output>}
      {canEcho && mode !== 'alone' && <button type="button" aria-label={`${groupIndex + 1}번째 ${segments.unit} 듣고 따라 말하기`}
        disabled={capturing || !!take || !clips(true, group.from, group.to).length}
        onClick={() => expanded ? startEcho(group.from, group.to) : practicePassage(group.from, group.to)}>
        <Speech aria-hidden size={28} />
      </button>}
      <button type="button" aria-disabled={groupIndex + 1 === paragraphs.length || capturing || !!take} aria-label={`다음 ${segments.unit}`}
        onClick={() => moveGroup(1)}><SkipForward aria-hidden /></button>
    </div>}
    {!steps && single && <div className="reader-focus-nav" role="group" aria-label="문장 이동">
      <button type="button" disabled={focusAt === 0 || recording} aria-label="이전 문장" onClick={() => moveSentence(focusAt - 1)}><SkipBack aria-hidden /></button>
      <output aria-label="현재 문장">{focusAt + 1} / {sentences.length}</output>
      <button type="button" disabled={focusAt === sentences.length - 1 || recording} aria-label="다음 문장" onClick={() => moveSentence(focusAt + 1)}><SkipForward aria-hidden /></button>
    </div>}
    {!single && mode === 'echo' && aligned && sentences.length > 1 && <div className="guide-reader-picker" role="group" aria-label="따라 읽을 문장">
      {sentences.map((_, i) => <button key={i} type="button" aria-pressed={i === selected} aria-label={`문장 ${i + 1}`} onClick={() => { if (i !== selected) moveSentence(i) }}>{i + 1}</button>)}
    </div>}
    {mode === 'echo' && take && <div className="reader-compare" role="group" aria-label="목소리 비교">
      {model && <>
        <button type="button" aria-label="책 소리만 듣기" aria-pressed={comparing === 'model'} onClick={() => compare('model')}><BookOpen size={30} aria-hidden /></button>
        <button type="button" aria-label="책 소리 다음에 내 목소리 이어 듣기" onClick={() => compare('both')}><ArrowLeftRight size={26} aria-hidden /><span className="folio-label" aria-hidden>Compare</span></button>
      </>}
      <button type="button" aria-label="내 목소리만 듣기" aria-pressed={comparing === 'mine'} onClick={() => compare('mine')}><AudioLines size={30} aria-hidden /></button>
      <button type="button" aria-label="내 녹음 지우기" onClick={() => { interrupt(); recorder.cancel() }}><Trash2 size={26} aria-hidden /></button>
    </div>}
    {resumeEcho && nextLine && <button className="reader-resume-echo" type="button"
      aria-label={`따라 말하기 계속, ${resumeEcho.page + 1}쪽 ${resumeEcho.index + 1}번째 문장${take ? ', 현재 녹음 지우기' : ''}, ${nextLine}`}
      onClick={() => {
        setAfterTake(null)
        focusPractice.current = true
        if (resumeEcho.page === page) recorder.cancel()
        advanceEcho(resumeEcho)
      }}>
      <Speech size={26} aria-hidden />
      <span lang="en">{nextLine}</span>
      <SkipForward size={26} aria-hidden />
    </button>}
    <div className="guide-reader-tools">
      <div className="reader-primary" data-folio-page={`${page + 1} / ${book.pages.length}`} role="group" aria-label="쪽 이동과 재생">
        <button type="button" className="guide-reader-tool reader-turn" onClick={() => go(page - 1)} disabled={page === 0} aria-label="앞 쪽"><ChevronLeft size={40} aria-hidden /></button>
        {!range && hasSound && mode !== 'alone' && mode !== 'echo' && <button type="button" className="guide-reader-tool reader-turn reader-replay" disabled={!wholePageAudio} onClick={() => playPage()} aria-label="이 쪽 다시 듣기">
          {playingAudio ? <RotateCcw size={32} aria-hidden /> : <Play size={32} fill="currentColor" aria-hidden />}
        </button>}
        {oneVisible && offersQuickEcho(focusAt) && quickEchoButton(focusAt)}
        {mode === 'echo' && hasSound && <>
          <button type="button" className="guide-reader-tool" data-echo={echo} onClick={() => startEcho(selected)} disabled={capturing || echo === 'listen' || echo === 'speak'} aria-label={aligned || sentences.length === 1 ? '한 문장 듣고 따라 말하기' : '이 쪽 듣고 따라 말하기'}><Play size={36} aria-hidden /></button>
          <button type="button" className="guide-reader-tool folio-record" data-recording={recording || undefined} onClick={() => {
            interrupt()
            if (turn?.next) setAfterTake(turn.next)
            if (waiting) recorder.cancel()
            else if (recording) recorder.stopRecording()
            else void recorder.start()
          }} aria-label={waiting ? '녹음 취소' : recording ? '녹음 끝내기' : '내 목소리 녹음'}>
            <span className="folio-label" aria-hidden>{waiting ? 'Cancel' : recording ? 'Stop' : 'Record'}</span>
            {waiting ? <X size={36} aria-hidden /> : recording ? <Square size={36} aria-hidden /> : recorder.status === 'unavailable' ? <MicOff size={36} aria-hidden /> : <Mic size={36} aria-hidden />}
          </button>
        </>}
        {(mode === 'listen' || mode === 'together') && canContinue && !range && page + 1 < book.pages.length
          ? <button type="button" className="guide-reader-tool reader-turn reader-through" aria-pressed={continuous}
            aria-label={`여기서 끝까지 듣기, 전체 ${book.pages.length}쪽 중 ${page + 1}쪽`} onClick={toggleContinuous}><span className="folio-label" aria-hidden>{continuous ? 'Stop' : 'To end'}</span>
            {continuous ? <Square size={21} fill="currentColor" aria-hidden /> : <ListMusic size={24} aria-hidden />}
            <span className="reader-page-position">{positionLabel}</span>
          </button>
          : <output className="reader-turn reader-page-position" aria-label="현재 쪽" aria-live="off">{positionLabel}</output>}
        <button type="button" className="guide-reader-tool guide-reader-next reader-turn" onClick={() => go(page + 1)} aria-label={page === book.pages.length - 1 ? (todayMode ? '질문으로' : '다 읽었어요') : '다음 쪽'}><ChevronRight size={40} aria-hidden /></button>
      </div>
      <div className="reader-secondary" role="group" aria-label="읽기 연습 도구">
        {visibleText && (canRepeat || segments.editable) && mode !== 'echo' &&
          <button type="button" ref={rangeToggle} className="guide-reader-tool" aria-label={canRepeat ? '구간 되풀이' : '읽을 구간 편집'} aria-pressed={picking} onClick={toggleRange}>
            {picking ? <Check size={32} aria-hidden /> : canRepeat ? <Repeat size={32} aria-hidden /> : <Scissors size={32} aria-hidden />}
          </button>}
        {range && canRepeat && <div className="reader-repeat" role="group" aria-label="선택 구간 재생">
          <output aria-live="polite">{range.from + 1}{range.pending ? ' – …' : range.from !== range.to ? ` – ${range.to + 1}` : ''}</output>
          {[1, 2, 3].map(times => <button type="button" key={times} className="guide-reader-tool"
            disabled={!passage.length} aria-label={`선택 구간 ${times}회 듣기`} onClick={() => repeatPassage(times)}>
            {times === 1 ? <Play size={26} aria-hidden /> : <Repeat size={23} aria-hidden />}{times}
          </button>)}
          {canEcho && mode !== 'alone' && <button type="button" className="guide-reader-tool reader-passage-echo" aria-label="선택 구간 듣고 따라 말하기"
            disabled={!passage.length || capturing || !!take} onClick={() => practicePassage(range.from, range.to + 1)}>
            <Speech size={30} aria-hidden />
          </button>}
        </div>}
        {single && canPlayParagraph && selectedBlock && <button type="button" className="guide-reader-tool" aria-label={`선택한 ${segments.unit} 듣기`} disabled={!clips(mode === 'alone', selectedBlock.from, selectedBlock.to).length} onClick={() => playParagraph(selectedBlock.from, selectedBlock.to)}><Pilcrow size={34} aria-hidden /></button>}
        {!range && canWalkWords && !capturing && mode !== 'walk' && <button type="button" className="guide-reader-tool" aria-pressed={wordAt !== null} onClick={() => { if (wordAt !== null) interrupt(); else sequence(wordClips.flatMap((url, index) => url ? [{ url, index }] : []), 'word') }} aria-label="낱말마다 짚어 읽기"><Pointer size={36} aria-hidden /></button>}
        {hasSound && <button type="button" className="guide-reader-tool" aria-pressed={rate === GUIDE_FLOW.slowRate} onClick={() => updateSettings({ speed: rate === GUIDE_FLOW.slowRate ? 1 : GUIDE_FLOW.slowRate })} aria-label="느리게"><Snail size={36} aria-hidden /></button>}
        {!range && mode === 'listen' && sentences.length > 0 && <button type="button" className="guide-reader-tool" aria-pressed={hideText} onClick={() => setView(hideText ? 'both' : 'picture')} aria-label="글 가리기">{hideText ? <BookOpen size={36} aria-hidden /> : <EyeOff size={36} aria-hidden />}</button>}
        {mode === 'echo' && hasSound && <>
          {single && canEcho && selectedBlock && <button type="button" className="guide-reader-tool"
            aria-label={`선택한 ${segments.unit} 듣고 따라 말하기`} disabled={capturing || !!take || !clips(true, selectedBlock.from, selectedBlock.to).length}
            onClick={() => practicePassage(selectedBlock.from, selectedBlock.to)}><Pilcrow size={32} aria-hidden /></button>}
          {aligned && sentences.length > 1 && voice?.every(line => line.clear) &&
            <button type="button" className="guide-reader-tool" aria-label="이 쪽 문장마다 듣고 따라 말하기" aria-pressed={echoScope === 'page'}
              disabled={capturing || !!take} onClick={() => echoScope === 'page' ? interrupt() : startEcho(0, sentences.length, 'page')}>
              <ListMusic size={36} aria-hidden />
            </button>}
          {canEcho && page > lastUnmatched && (page + 1 < book.pages.length || echoScope === 'book') &&
            <button type="button" className="guide-reader-tool reader-book-echo" aria-label="선택한 문장부터 책 끝까지 듣고 따라 말하기" aria-pressed={echoScope === 'book'}
              disabled={capturing || !!take} onClick={() => echoScope === 'book' ? interrupt() : startEcho(selected, sentences.length, 'book')}>
              <BookOpen size={24} aria-hidden /><Speech size={24} aria-hidden />
            </button>}
          {!capturing && checkWord && <SpeakCheck key={`${page}-${selected}`} word={checkWord} replay={playClear} disabled={queue !== null || echo === 'speak'} />}
        </>}
      </div>
    </div>
    <p className="kids-sr" role="status">{failed ? '소리를 재생하지 못했어요. 다시 들어 보세요.'
      : comparing === 'model' ? '책 소리' : comparing === 'mine' ? '내 목소리'
      : recording ? '녹음하고 있어요.' : waiting ? '녹음을 준비하고 있어요.'
      : echo === 'speak' ? (manualTurns ? '따라 말한 다음 다 말했어요를 눌러요' : '이제 따라 말해 봐요')
      : recorder.status === 'unavailable' ? '녹음 없이 따라 말해도 돼요.'
      : book.narrationMissing ? '이 책은 아직 소리가 없어요. 글을 보며 읽어요.' : ''}</p>
    <div className="reader-navigation">
    {mode !== 'walk' && sentences.length > 0 && !picking && <button type="button" className="reader-text-only"
      aria-label="그림 가리기" aria-pressed={textOnly} disabled={capturing} onClick={() => setView(textOnly ? 'both' : 'text')}>
      {textOnly ? <PictureIcon size={28} aria-hidden /> : <ImageOff size={28} aria-hidden />}
    </button>}
    {visibleText && !picking && <ReaderHighlights playingAudio={playingAudio} manualTurns={manualTurns} extraTime={extraTime} initialSaved={initialPanel && markedPage >= 0} initialQuery={initialPanel ? search?.query : undefined} book={book} page={page} through={reread ? book.pages.length - 1 : Math.max(page, through)}
      locate={!take ? (next, sentence) => {
        go(next)
        setFound({ page: next, sentence })
      } : undefined}
      practice={audioMode('echo') && !take ? (next, sentence) => {
        setMode('echo')
        setPractice({ page: next, sentence })
        go(next)
      } : undefined}
      marks={marks} disabled={capturing} stop={interrupt} play={play} rate={rate} onHelp={mode === 'alone' ? onHelp : undefined} />}
    {controls?.storage && <AudioStorage state={controls.storage} />}
    <ReaderPages key={JSON.stringify([controls?.childId, book.id, book.revision])} book={book} page={page}
      through={reread ? book.pages.length - 1 : through} childId={controls?.childId} disabled={capturing} stop={interrupt} go={go} />
    </div>
    </div>
  </section>
}
