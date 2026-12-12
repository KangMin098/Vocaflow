// apps/web/src/components/kids/PlayOpenCinema.tsx
'use client'
/* eslint-disable @next/next/no-img-element -- 승인된 열린 영상 포스터·핍 그림은 원래 비율 그대로 쓴다. */
// Play 「열린 영상관」 — 권리 확인을 마친 공개 라이선스 단편 영상 위에 영어 학습 층(장면 자막 · 멈춤 질문)을 얹는다.
// 멈춤 질문의 정답은 미리 저작돼 있고(lesson.ts), 고르기·다시 보기는 서버에 쓰지 않으며 숙달·점수에 넣지 않는다.
// 영상 끝(또는 「만든 사람들」 단추)에는 크레디트를 고치지 않고 그대로 보여 준다 — 출처 표기는 빠뜨릴 수 없다.
import { useCallback, useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'
import { Check, Clapperboard, Film, Pause, Play, RotateCcw, Star, Undo2, Users, X } from 'lucide-react'
import type { LessonCue, PublishedOpenVideoLesson } from '@/lib/play-video-sources/lesson'
import { track } from '@/lib/analytics/client'
import { PlayBurst } from './PlayBurst'
import './play-open-cinema.css'

type Catalog = { status: 'ok' | 'unavailable'; lessons: PublishedOpenVideoLesson[] }

/** 자막 끝보다 이만큼 앞에서 멈춘다(timeupdate 는 0.25~1초 간격이라 끝을 지나친 뒤에야 알 수 있다). */
export const STOP_LEAD_SEC = 0.2
/** 재생 중 이 간격 안에서 멈춤 지점을 「지나쳤다」면 멈춘다. 더 멀리 건너뛴 것은 아이가 넘긴 것으로 본다. */
const CROSS_WINDOW_SEC = 2
/** 멈춤 지점 바로 뒤에 내려앉았을 때(찾아가기·영상 끝)도 멈춘다. */
const LAND_WINDOW_SEC = 0.75
/** 맞힌 뒤 축하를 보여 주고 영상이 다시 움직일 때까지. */
export const RESUME_AFTER_MS = 1200

/** 지금 멈춰야 하는 멈춤 질문. 한 번 본 질문(fired)은 이번 보기에서 다시 멈추지 않는다. */
export function dueStop(cues: readonly LessonCue[], fired: ReadonlySet<string>, previous: number, now: number): LessonCue | null {
  for (const cue of cues) {
    if (!cue.stop || fired.has(cue.id)) continue
    const at = cue.endSec - STOP_LEAD_SEC
    const crossed = previous < at && now >= at && now - previous <= CROSS_WINDOW_SEC
    const landed = now >= at && now <= cue.endSec + LAND_WINDOW_SEC
    if (crossed || landed) return cue
  }
  return null
}

/** 길이 → 「2분 5초」 · 「45초」. */
export function formatLength(seconds: number): string {
  const total = Math.max(0, Math.round(Number.isFinite(seconds) ? seconds : 0))
  const minutes = Math.floor(total / 60), rest = total % 60
  if (!minutes) return `${rest}초`
  return rest ? `${minutes}분 ${rest}초` : `${minutes}분`
}

/** 자막을 낱말 조각으로. 학습 낱말(words)이면 word 에 그 낱말을 담는다. */
export function captionTokens(caption: string, words: readonly string[]): { text: string; word: string | null }[] {
  const learn = new Set(words.map(word => word.toLowerCase()))
  return caption.split(/\s+/).filter(Boolean).map(text => {
    const core = text.toLowerCase().replace(/^[^a-z']+|[^a-z']+$/g, '')
    return { text, word: learn.has(core) ? core : null }
  })
}

function isLesson(value: unknown): value is PublishedOpenVideoLesson {
  const lesson = value as PublishedOpenVideoLesson
  return !!lesson && typeof lesson === 'object' && typeof lesson.id === 'string' && typeof lesson.titleKo === 'string' && typeof lesson.sourceName === 'string'
    && typeof lesson.videoUrl === 'string' && typeof lesson.posterUrl === 'string' && typeof lesson.durationSec === 'number' && typeof lesson.credits === 'string'
    && Array.isArray(lesson.cues) && lesson.cues.every(cue => !!cue && typeof cue.id === 'string' && typeof cue.atSec === 'number' && typeof cue.endSec === 'number' && typeof cue.caption === 'string' && Array.isArray(cue.words)
      && (cue.stop === undefined || (typeof cue.stop.prompt === 'string' && Array.isArray(cue.stop.choices) && typeof cue.stop.answer === 'string')))
}

function readCatalog(value: unknown): Catalog {
  const data = value as Partial<Catalog> | null
  if (!data || data.status !== 'ok' || !Array.isArray(data.lessons)) return { status: 'unavailable', lessons: [] }
  return { status: 'ok', lessons: data.lessons.filter(isLesson) }
}

const kidsAction = (action: 'open_video_open' | 'open_video_right' | 'open_video_retry' | 'open_video_complete') => track({ name: 'kids_action', props: { action, activity: 'none' } })

export function PlayOpenCinema({ childId }: { childId: string }) {
  const [load, setLoad] = useState<{ state: 'loading' } | { state: 'ready'; catalog: Catalog }>({ state: 'loading' })
  const [attempt, setAttempt] = useState(0)
  const [selected, setSelected] = useState<PublishedOpenVideoLesson | null>(null)
  const returnTo = useRef<string | null>(null), shelf = useRef<HTMLDivElement>(null)
  const headingId = useId()

  useEffect(() => {
    let alive = true
    setLoad({ state: 'loading' })
    fetch(`/api/kids/open-videos?${new URLSearchParams({ childId })}`, { cache: 'no-store' })
      .then(response => (response.ok ? response.json() : null))
      .then(data => { if (alive) setLoad({ state: 'ready', catalog: readCatalog(data) }) })
      .catch(() => { if (alive) setLoad({ state: 'ready', catalog: { status: 'unavailable', lessons: [] } }) })
    return () => { alive = false }
  }, [childId, attempt])

  // 영상을 닫으면 그 영상을 연 포스터 카드로 초점을 돌려준다.
  useEffect(() => {
    if (selected || !returnTo.current) return
    shelf.current?.querySelector<HTMLButtonElement>(`[data-lesson="${CSS.escape(returnTo.current)}"]`)?.focus()
  }, [selected])

  const close = useCallback(() => setSelected(null), [])
  const lessons = load.state === 'ready' ? load.catalog.lessons : []

  return <section className="poc" aria-labelledby={headingId}>
    <h3 id={headingId} className="poc-heading break-keep"><Clapperboard size={30} aria-hidden="true" /><span>열린 영상관</span><small lang="en">Open Cinema</small></h3>
    {selected ? <OpenCinemaPlayer key={selected.id} lesson={selected} onClose={close} /> : <>
      {load.state === 'loading' && <p className="poc-note break-keep" role="status"><Film size={34} aria-hidden="true" className="poc-note-icon" />영상을 가져오고 있어요</p>}
      {load.state === 'ready' && load.catalog.status === 'unavailable' && <div className="poc-note" role="status">
        <img src="/kids/pip-pose-think.webp" alt="" width={84} height={84} />
        <p className="break-keep">지금은 영상을 불러오지 못했어요</p>
        <button type="button" className="poc-button" onClick={() => setAttempt(value => value + 1)}><RotateCcw size={26} aria-hidden="true" /><span>다시 해 보기</span></button>
      </div>}
      {load.state === 'ready' && load.catalog.status === 'ok' && lessons.length === 0 && <div className="poc-note" role="status">
        <img src="/kids/pip-pose-sleep.webp" alt="" width={84} height={84} />
        <p className="break-keep">아직 영상이 없어요</p>
      </div>}
      {lessons.length > 0 && <div ref={shelf} className="poc-shelf" role="list" aria-label="열린 영상 고르기">{lessons.map((lesson, index) => {
        const stops = lesson.cues.filter(cue => cue.stop).length
        return <div role="listitem" key={lesson.id} className="poc-shelf-item" style={{ '--poc-i': index } as React.CSSProperties}>
          <button type="button" className="poc-card" data-lesson={lesson.id} aria-label={`${lesson.titleKo} 영상 보기, ${lesson.sourceName}, ${formatLength(lesson.durationSec)}, 멈춤 질문 ${stops}개`} onClick={() => { returnTo.current = lesson.id; setSelected(lesson); kidsAction('open_video_open') }}>
            <span className="poc-card-poster"><img src={lesson.posterUrl} alt="" draggable={false} /><span className="poc-card-play" aria-hidden="true"><Play size={34} /></span><span className="poc-card-length" aria-hidden="true">{formatLength(lesson.durationSec)}</span></span>
            <span className="poc-card-title break-keep" aria-hidden="true">{lesson.titleKo}</span>
            <span className="poc-card-source break-keep" aria-hidden="true">{lesson.sourceName}<span className="poc-card-stops"><Star size={16} />{stops}</span></span>
          </button>
        </div>
      })}</div>}
    </>}
  </section>
}

type Phase = 'watch' | 'credits'

export function OpenCinemaPlayer({ lesson, onClose }: { lesson: PublishedOpenVideoLesson; onClose: () => void }) {
  const player = useRef<HTMLDivElement>(null), video = useRef<HTMLVideoElement>(null), playButton = useRef<HTMLButtonElement>(null), stopCard = useRef<HTMLElement>(null)
  const creditsHeading = useRef<HTMLHeadingElement>(null), continueButton = useRef<HTMLButtonElement>(null)
  const fired = useRef(new Set<string>()), lastTime = useRef(0), activeStop = useRef<LessonCue | null>(null), ended = useRef(false)
  const resumeTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [phase, setPhase] = useState<Phase>('watch')
  const [creditsFrom, setCreditsFrom] = useState<'end' | 'button'>('end')
  const [playing, setPlaying] = useState(false)
  const [time, setTime] = useState(0)
  const [stop, setStop] = useState<LessonCue | null>(null)
  const [tried, setTried] = useState<string[]>([])
  const [solved, setSolved] = useState(false)
  const [solvedIds, setSolvedIds] = useState<string[]>([])
  const [failed, setFailed] = useState(false)
  // 멈춤 카드가 닫히거나 크레디트에서 돌아올 때 재생 단추로 초점을 돌려준다(단추가 다시 그려진 뒤에).
  const [focusPlay, setFocusPlay] = useState(0)
  const promptId = useId(), creditsId = useId()
  const stops = lesson.cues.filter(cue => cue.stop)
  const length = lesson.durationSec > 0 ? lesson.durationSec : 1

  // 극장 창 안에서 선반이 이야기 카드 아래에 있어, 가로 패드(1180×820)에서는 영상을 열어도 창이 맨 위로 돌아가
  // 영상 윗부분만 보이고 재생 단추는 화면 밖에 남았다(실화면 2026-12-13). 플레이어 전체를 창 안으로 끌어온 뒤 초점을 준다.
  useEffect(() => {
    player.current?.scrollIntoView?.({ block: 'nearest' })
    playButton.current?.focus({ preventScroll: true })
  }, [])
  useEffect(() => () => { if (resumeTimer.current) clearTimeout(resumeTimer.current) }, [])
  useEffect(() => { if (stop) stopCard.current?.focus() }, [stop])
  useEffect(() => { if (focusPlay) (activeStop.current ? stopCard.current : playButton.current)?.focus() }, [focusPlay])
  useEffect(() => { if (phase === 'credits') creditsHeading.current?.focus() }, [phase])
  useEffect(() => { if (solved) continueButton.current?.focus() }, [solved])

  function startPlayback() {
    const element = video.current
    if (!element) return
    setPlaying(true)
    try {
      const pending = element.play()
      if (pending && typeof pending.catch === 'function') pending.catch(() => setPlaying(false))
    } catch { setPlaying(false) }
  }
  function pausePlayback() { video.current?.pause(); setPlaying(false) }

  function finish() {
    ended.current = true; pausePlayback(); setCreditsFrom('end'); setPhase('credits')
    kidsAction('open_video_complete')
  }

  /** 시각이 움직일 때마다(재생·찾아가기·끝) 멈춤 질문을 확인한다. 멈췄으면 true. */
  function tick(now: number): boolean {
    const previous = lastTime.current
    lastTime.current = now; setTime(now)
    if (activeStop.current) return true
    const due = dueStop(lesson.cues, fired.current, previous, now)
    if (!due) return false
    fired.current.add(due.id); activeStop.current = due
    pausePlayback(); setTried([]); setSolved(false); setStop(due)
    return true
  }

  function resume() {
    if (resumeTimer.current) { clearTimeout(resumeTimer.current); resumeTimer.current = null }
    activeStop.current = null; setStop(null); setTried([]); setSolved(false)
    if (ended.current || video.current?.ended) { finish(); return }
    setFocusPlay(value => value + 1)
    startPlayback()
  }

  function pick(choice: string) {
    const current = activeStop.current
    if (!current?.stop || solved) return
    if (choice === current.stop.answer) {
      setSolved(true); setSolvedIds(previous => [...new Set([...previous, current.id])])
      kidsAction('open_video_right')
      resumeTimer.current = setTimeout(resume, RESUME_AFTER_MS)
    } else {
      setTried(previous => (previous.includes(choice) ? previous : [...previous, choice]))
      kidsAction('open_video_retry')
    }
  }

  function toggle() {
    if (failed || activeStop.current) return
    if (playing) { pausePlayback(); return }
    if (ended.current) { restart(); return }
    startPlayback()
  }

  function back10() {
    const element = video.current
    if (!element || failed) return
    const next = Math.max(0, (element.currentTime || 0) - 10)
    element.currentTime = next
    lastTime.current = next; setTime(next)
  }

  function restart() {
    if (resumeTimer.current) { clearTimeout(resumeTimer.current); resumeTimer.current = null }
    fired.current = new Set(); activeStop.current = null; ended.current = false; lastTime.current = 0
    setStop(null); setTried([]); setSolved(false); setSolvedIds([]); setTime(0); setPhase('watch')
    const element = video.current
    if (element) element.currentTime = 0
    setFocusPlay(value => value + 1)
    startPlayback()
  }

  function openCredits() {
    // 맞힌 뒤 자동 이어 보기가 기다리는 중이면 멈춘다 — 크레디트를 보는 동안 영상이 혼자 움직이지 않게.
    if (resumeTimer.current) { clearTimeout(resumeTimer.current); resumeTimer.current = null }
    pausePlayback(); setCreditsFrom(ended.current ? 'end' : 'button'); setPhase('credits')
  }
  function backToVideo() {
    setPhase('watch'); setFocusPlay(value => value + 1)
  }

  function retryLoad() {
    setFailed(false)
    video.current?.load()
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key !== 'Escape') return
    event.preventDefault(); event.stopPropagation()
    onClose()
  }

  const cue = lesson.cues.find(item => time >= item.atSec && time < item.endSec) ?? null
  // 멈춤 질문 동안은 자막을 감춰 장면을 보고 고르게 한다. 틀리면 그 자막을 정답 낱말을 밝혀 다시 보여 준다.
  const shownCue = stop ? (tried.length || solved ? stop : null) : cue
  const answer = stop?.stop?.answer ?? null

  return <div ref={player} className="poc-player" data-phase={phase} onKeyDown={onKeyDown}>
    <div className="poc-player-top">
      <p className="poc-player-title break-keep"><Film size={24} aria-hidden="true" /><span>{lesson.titleKo}</span></p>
      <button type="button" className="poc-button poc-close" aria-label="영상 닫고 목록으로" onClick={onClose}><X size={30} aria-hidden="true" /></button>
    </div>
    <div className="poc-stage" hidden={phase === 'credits'}>
      <video ref={video} className="poc-video" src={lesson.videoUrl} poster={lesson.posterUrl} playsInline preload="metadata" aria-label={`${lesson.titleKo} 영상`}
        onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onError={() => { setFailed(true); setPlaying(false) }}
        onTimeUpdate={event => { tick(event.currentTarget.currentTime) }} onSeeked={event => { tick(event.currentTarget.currentTime) }}
        onEnded={event => {
          ended.current = true
          const element = event.currentTarget
          const end = Number.isFinite(element.duration) && element.duration > 0 ? element.duration : Math.max(element.currentTime, lesson.durationSec)
          if (!tick(end)) finish()
        }} />
      {shownCue && <p className="poc-caption" lang="en" aria-hidden="true">{captionTokens(shownCue.caption, shownCue.words).map((token, index) => <span key={`${shownCue.id}-${index}`} className="poc-chip" data-learn={token.word ? true : undefined} data-answer={stop && token.word === answer ? true : undefined}>{stop && token.word === answer && <Star size={18} aria-hidden="true" />}{token.text}</span>)}</p>}
      <p className="kids-sr" aria-live="polite" lang="en">{shownCue ? shownCue.caption : ''}</p>
      {failed && <div className="poc-error" role="alert">
        <img src="/kids/pip-pose-think.webp" alt="" width={84} height={84} />
        <p className="break-keep">영상을 열 수 없어요</p>
        <div className="poc-row"><button type="button" className="poc-button" onClick={retryLoad}><RotateCcw size={26} aria-hidden="true" /><span>다시 열기</span></button><button type="button" className="poc-button" onClick={onClose}><Undo2 size={26} aria-hidden="true" /><span>다른 영상 고르기</span></button></div>
      </div>}
      {stop?.stop && <section ref={stopCard} tabIndex={-1} className="poc-stop" role="group" aria-labelledby={promptId} data-state={solved ? 'right' : tried.length ? 'wrong' : 'ask'}>
        <img className="poc-stop-pip" src={solved ? '/kids/pip-pose-cheer.webp' : '/kids/pip-pose-think.webp'} alt="" width={88} height={88} />
        <h4 id={promptId} className="poc-stop-prompt break-keep">{stop.stop.prompt}</h4>
        <div className="poc-choices">{stop.stop.choices.map(choice => {
          const wrong = tried.includes(choice), right = solved && choice === stop.stop?.answer
          return <button type="button" key={choice} lang="en" className="poc-choice" data-tried={wrong || undefined} data-right={right || undefined} aria-label={`${choice}${wrong ? ', 다시 골라 봐요' : ''}${right ? ', 맞았어요' : ''}`} aria-disabled={solved || undefined} onClick={() => pick(choice)}>
            <span>{choice}</span>{wrong && <X size={26} aria-hidden="true" />}{right && <Check size={28} aria-hidden="true" />}
          </button>
        })}</div>
        <p className="poc-feedback break-keep" role="status">{solved ? '맞았어요! 영상이 다시 움직여요.' : tried.length ? '괜찮아요. 자막에서 별이 붙은 낱말을 보고 다시 골라 봐요.' : ''}</p>
        {solved && <><PlayBurst big /><button ref={continueButton} type="button" className="poc-button poc-continue" onClick={resume}><Play size={26} aria-hidden="true" /><span>바로 이어 보기</span></button></>}
      </section>}
    </div>
    <div className="poc-progress" aria-hidden="true" hidden={phase === 'credits'}>
      <span className="poc-progress-fill" style={{ width: `${Math.min(100, (time / length) * 100)}%` }} />
      {stops.map(item => <i key={item.id} className="poc-progress-stop" data-done={solvedIds.includes(item.id) || undefined} style={{ left: `${Math.min(100, (item.endSec / length) * 100)}%` }}>{solvedIds.includes(item.id) ? <Check size={14} /> : <Star size={14} />}</i>)}
    </div>
    {phase === 'watch' && <div className="poc-controls">
      <button ref={playButton} type="button" className="poc-button poc-play" aria-label={playing ? '잠깐 멈추기' : '영상 보기'} disabled={failed || !!stop} onClick={toggle}>{playing ? <Pause size={40} aria-hidden="true" /> : <Play size={40} aria-hidden="true" />}<span aria-hidden="true">{playing ? '멈추기' : '보기'}</span></button>
      <button type="button" className="poc-button" aria-label="다시 보기, 10초 뒤로" disabled={failed || !!stop} onClick={back10}><RotateCcw size={30} aria-hidden="true" /><span aria-hidden="true">10초 뒤로</span></button>
      <span className="poc-stop-count" aria-label={`멈춤 질문 ${stops.length}개 중 ${solvedIds.length}개 맞힘`}><Star size={22} aria-hidden="true" /><span aria-hidden="true">{solvedIds.length}/{stops.length}</span></span>
      <button type="button" className="poc-button" onClick={openCredits}><Users size={28} aria-hidden="true" /><span>만든 사람들</span></button>
    </div>}
    {phase === 'credits' && <section className="poc-credits" aria-labelledby={creditsId}>
      {creditsFrom === 'end' && <PlayBurst pieces={12} />}
      <h4 id={creditsId} ref={creditsHeading} tabIndex={-1} className="poc-credits-heading break-keep"><Users size={30} aria-hidden="true" />만든 사람들</h4>
      {creditsFrom === 'end' && <p className="poc-credits-done break-keep">끝까지 봤어요! 멈춤 질문 {stops.length}개 중 {solvedIds.length}개를 맞혔어요.</p>}
      <p className="poc-credits-title break-keep">{lesson.titleKo}</p>
      <dl className="poc-credits-source"><dt>출처</dt><dd>{lesson.sourceName}</dd></dl>
      <p className="poc-credits-text" data-testid="open-video-credits">{lesson.credits}</p>
      <div className="poc-row">
        {creditsFrom === 'button' ? <button type="button" className="poc-button" onClick={backToVideo}><Film size={26} aria-hidden="true" /><span>영상으로 돌아가기</span></button>
          : <button type="button" className="poc-button" onClick={restart}><RotateCcw size={26} aria-hidden="true" /><span>처음부터 다시 보기</span></button>}
        <button type="button" className="poc-button" onClick={onClose}><Undo2 size={26} aria-hidden="true" /><span>다른 영상 고르기</span></button>
      </div>
    </section>}
  </div>
}
