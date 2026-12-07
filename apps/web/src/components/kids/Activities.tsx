// apps/web/src/components/kids/Activities.tsx
'use client'
import { useCallback, useEffect, useRef, useState } from 'react'
import { ArrowRight, Check, Ear, Mic, Play, RotateCcw, Square, Volume2, X, Hourglass } from 'lucide-react'
import { KidsFigure as Figure } from './KidsFigure'
import { TRACE_GUIDES } from './trace-guides'
import { useVoiceRecorder } from './useVoiceRecorder'
import type { KidsActivity, KidsAttempt } from './contracts'

export type KidsFeedback = 'correct' | 'retry' | 'help'
type Props = { activity: KidsActivity; play: (src: string) => void; stopAudio?: () => void; onCaptureChange?: (capturing: boolean) => void; playingAudio?: string | null; onComplete: (attempt: KidsAttempt) => void | Promise<void>; onFeedback?: (state: KidsFeedback) => void; onBookBegin?: (readId: string) => Promise<void | import('./contracts').KidsBookPosition>; onBookPage?: (readId: string, pageIndex: number) => Promise<void> }
type OfKind<K extends KidsActivity['kind']> = Extract<KidsActivity, { kind: K }>

function Next({ onClick, label = '다음 활동', icon = <ArrowRight size={44} /> }: { onClick: () => void | Promise<void>; label?: string; icon?: React.ReactNode }) {
  const sending = useRef(false)
  const [pending, setPending] = useState(false)
  const [failed, setFailed] = useState(false)
  async function advance() {
    if (sending.current) return
    sending.current = true; setPending(true); setFailed(false)
    try { await onClick() }
    catch { setFailed(true) }
    finally { sending.current = false; setPending(false) }
  }
  return <><button className="kids-button kids-next" aria-label={label} disabled={pending} aria-busy={pending} onClick={() => void advance()}>{pending ? <Hourglass size={44} /> : icon}</button>{failed && <p className="kids-sr" role="alert">다음 활동을 열지 못했어요. 같은 단추를 다시 눌러요.</p>}</>
}

function ChoiceActivity({ activity, play, onComplete, onFeedback, playingAudio }: Props & { activity: OfKind<'listen'> | OfKind<'initial'> }) {
  const [mistakes, setMistakes] = useState(0)
  const mistakeCount = useRef(0)
  const first = useRef<boolean | null>(null)
  const [solved, setSolved] = useState(false)
  const solvedRef = useRef(false)
  const [lastChoice, setLastChoice] = useState<string | null>(null)
  const prompt = useRef<HTMLButtonElement>(null)
  const answer = activity.kind === 'listen' ? activity.target.word : activity.answer
  function choose(value: string) {
    if (solvedRef.current) return
    const correct = value === answer
    if (first.current === null) first.current = correct
    setLastChoice(value)
    if (correct) { solvedRef.current = true; setSolved(true); play(activity.target.audio); onFeedback?.('correct') }
    else {
      mistakeCount.current += 1
      setMistakes(mistakeCount.current)
      play(activity.target.audio)
      onFeedback?.(mistakeCount.current >= 2 ? 'help' : 'retry')
      prompt.current?.focus({ preventScroll: true })
    }
  }
  function choiceState(value: string) {
    if (solved) return value === answer ? 'solved' : 'idle'
    if (mistakes >= 2 && value === answer) return 'hint'
    return value === lastChoice ? 'retry' : 'idle'
  }
  return <div className="kids-choice-scene kids-activity-board" data-state={solved ? 'solved' : mistakes ? 'retry' : 'listening'}>
    <div className="kids-choice-orbit">
      <button ref={prompt} className="kids-prompt" data-speaking={playingAudio === activity.target.audio} aria-label={activity.kind === 'listen' ? '낱말 다시 듣기' : `${activity.target.ko} 소리 듣기`} onClick={() => play(activity.target.audio)}>
        <span className="kids-card-art" aria-hidden="true">{activity.kind === 'listen' ? <Ear size={76} /> : <Figure word={activity.target} size={150} />}</span><Volume2 size={32} aria-hidden="true" />
      </button>
      <div className="kids-choices">
        {activity.kind === 'listen' ? activity.choices.map(word => <button key={word.word} className={`kids-answer ${mistakes >= 2 && word.word === answer ? 'kids-hint' : ''}`} data-choice-state={choiceState(word.word)} aria-label={word.ko} disabled={solved} onClick={() => choose(word.word)}><span className="kids-card-art" aria-hidden="true"><Figure word={word} size={145} /></span>{solved && word.word === answer && <Check className="kids-correct" size={38} aria-hidden="true" />}</button>) : activity.choices.map(choice => <button key={choice.letter} className={`kids-answer kids-letter ${mistakes >= 2 && choice.letter === answer ? 'kids-hint' : ''}`} data-choice-state={choiceState(choice.letter)} aria-label={`글자 ${choice.letter}`} disabled={solved} onClick={() => choose(choice.letter)}><span className="kids-card-art" aria-hidden="true">{choice.letter}</span>{solved && choice.letter === answer && <Check className="kids-correct" size={38} aria-hidden="true" />}</button>)}
      </div>
    </div>
    <p className="kids-sr" role="status">{solved ? '찾았어요! 다음 화살표를 눌러요.' : mistakes ? '소리를 다시 듣고 골라 봐요.' : activity.instruction}</p>
    <div className="kids-response-dock">{solved && <Next onClick={() => onComplete({ activityId: activity.id, kind: activity.kind, firstCorrect: first.current, assisted: mistakes >= 2 })} />}</div>
  </div>
}

function TraceActivity({ activity, play, onComplete }: Props & { activity: OfKind<'trace'> }) {
  const [paths, setPaths] = useState<string[]>([])
  const guide = TRACE_GUIDES[activity.letter]
  const start = guide ? { x: guide.x, y: guide.y } : { x: 200, y: 150 }
  const [cursor, setCursor] = useState(start)
  const pad = useRef<SVGSVGElement>(null)
  const pointer = useRef<number | null>(null)
  const lastPoint = useRef(start)
  const endStroke = useCallback(() => {
    const id = pointer.current
    pointer.current = null
    if (id !== null && pad.current?.hasPointerCapture?.(id)) pad.current.releasePointerCapture(id)
  }, [])
  useEffect(() => {
    const hidden = () => { if (document.visibilityState === 'hidden') endStroke() }
    document.addEventListener('visibilitychange', hidden); window.addEventListener('pagehide', endStroke)
    return () => { document.removeEventListener('visibilitychange', hidden); window.removeEventListener('pagehide', endStroke); endStroke() }
  }, [endStroke])
  const hasInput = paths.some(path => path.includes('L'))
  function drawWithKeyboard(event: React.KeyboardEvent<SVGSVGElement>) {
    const direction: Record<string, [number, number]> = { ArrowUp: [0, -10], ArrowDown: [0, 10], ArrowLeft: [-10, 0], ArrowRight: [10, 0] }
    const offset = direction[event.key]
    if (!offset) return
    event.preventDefault()
    if (pointer.current !== null) return
    const next = { x: Math.max(5, Math.min(395, cursor.x + offset[0])), y: Math.max(5, Math.min(295, cursor.y + offset[1])) }
    if (next.x === cursor.x && next.y === cursor.y) return
    setPaths(previous => [...previous, `M${cursor.x},${cursor.y} L${next.x},${next.y}`])
    setCursor(next)
  }
  function point(event: React.PointerEvent<SVGSVGElement>) {
    const bounds = event.currentTarget.getBoundingClientRect()
    if (!bounds.width || !bounds.height) return null
    return { x: Math.max(5, Math.min(395, Math.round((event.clientX - bounds.left) / bounds.width * 400))),
      y: Math.max(5, Math.min(295, Math.round((event.clientY - bounds.top) / bounds.height * 300))) }
  }
  return <div className="kids-trace-scene kids-activity-board">
    <svg ref={pad} className="kids-trace-pad" data-drawn={hasInput} viewBox="0 0 400 300" role="application" tabIndex={0} aria-label={`${activity.letter} 따라 그리기. 손이나 펜으로 그리거나 방향키로 붓을 움직여요.`} onKeyDown={drawWithKeyboard}
      onPointerDown={event => { if (pointer.current !== null || event.button !== 0 || (!event.isPrimary && event.pointerType !== 'mouse')) return; const position = point(event); if (!position) return; event.preventDefault(); event.currentTarget.setPointerCapture(event.pointerId); pointer.current = event.pointerId; lastPoint.current = position; setCursor(position); setPaths(previous => [...previous, `M${position.x},${position.y}`]) }}
      onPointerMove={event => { if (pointer.current !== event.pointerId) return; const next = point(event); if (!next || (next.x === lastPoint.current.x && next.y === lastPoint.current.y)) return; lastPoint.current = next; setCursor(next); setPaths(previous => previous.map((path, index) => index === previous.length - 1 ? `${path} L${next.x},${next.y}` : path)) }}
      onPointerUp={event => { if (pointer.current === event.pointerId) endStroke() }} onPointerCancel={event => { if (pointer.current === event.pointerId) endStroke() }} onLostPointerCapture={event => { if (pointer.current === event.pointerId) pointer.current = null }}>
      {guide ? <g className="kids-trace-guide" aria-hidden="true">
        <path className="kids-trace-guide-road" d={guide.path} fill="none" stroke="#e0e8df" strokeWidth={48} strokeLinecap="round" />
        <path className="kids-trace-guide-direction" d={guide.path} fill="none" stroke="#749789" strokeWidth={3} strokeDasharray="7 10" strokeLinecap="round" />
        <circle className="kids-trace-guide-start" cx={guide.x} cy={guide.y} r={13} fill="#ffd45f" stroke="#183e60" strokeWidth={3} />
        {activity.letter === 'S' && <path className="kids-trace-guide-arrow" d="M249 48 L237 56 L251 62" fill="none" stroke="#183e60" strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" />}
      </g> : <text x="200" y="240" textAnchor="middle" className="kids-trace-letter">{activity.letter}</text>}
      {paths.map((path, index) => <path className="kids-trace-ink" key={index} d={path} fill="none" stroke="#246fa8" strokeWidth="10" strokeLinecap="round" strokeLinejoin="round" />)}
      <circle className="kids-trace-cursor" cx={cursor.x} cy={cursor.y} r={9} fill="#ffd45f" stroke="#183e60" strokeWidth={3} aria-hidden="true" />
    </svg>
    <div className="kids-tools">
      <button className="kids-button" aria-label="글자 소리 듣기" onClick={() => play(activity.letterAudio)}><Volume2 size={36} /></button>
      <button className="kids-button" aria-label="지우고 다시 그리기" onClick={() => { endStroke(); setPaths([]); setCursor(start) }}><RotateCcw size={36} /></button>
    </div>
    <p className="kids-sr" role="status">{hasInput ? '그린 선이 남았어요. 더 그리거나 다음 활동으로 가요.' : guide ? '동그란 점에서 점선을 따라 그려요.' : activity.instruction}</p>
    <div className="kids-response-dock">{hasInput && <Next onClick={() => onComplete({ activityId: activity.id, kind: 'trace', firstCorrect: null, assisted: false })} />}</div>
  </div>
}

function RepeatActivity({ activity, play, stopAudio, onCaptureChange, onComplete }: Props & { activity: OfKind<'repeat'> }) {
  const { status, recording, start, stopRecording, cancel } = useVoiceRecorder()
  const [completing, setCompleting] = useState(false)
  const finishing = useRef(false)
  const waiting = status === 'requesting' || status === 'finalizing'
  const capturing = waiting || status === 'recording'
  useEffect(() => { onCaptureChange?.(capturing); return () => onCaptureChange?.(false) }, [capturing, onCaptureChange])
  function record() { if (finishing.current) return; stopAudio?.(); if (status === 'recording') stopRecording(); else void start() }
  async function complete() {
    if (finishing.current) return
    finishing.current = true; setCompleting(true); stopAudio?.(); cancel()
    try { await onComplete({ activityId: activity.id, kind: 'repeat', firstCorrect: null, assisted: false }) }
    finally { finishing.current = false; setCompleting(false) }
  }
  return <div className="kids-repeat-scene kids-activity-board" data-recording={status === 'recording'} data-voice-state={status}>
    <button className="kids-picture" disabled={capturing || completing} aria-label={`${activity.target.ko} 듣고 따라 말하기`} onClick={() => play(activity.target.audio)}><span className="kids-card-art" aria-hidden="true"><Figure word={activity.target} size={180} /></span><Volume2 size={36} aria-hidden="true" /></button>
    <div className="kids-tools">
      <button className={`kids-button kids-record ${status === 'recording' ? 'kids-recording' : ''}`} disabled={waiting || completing} aria-busy={waiting} onClick={record} aria-label={status === 'recording' ? '녹음 끝내기' : '내 목소리 녹음'}>{waiting ? <Hourglass size={40} /> : status === 'recording' ? <Square size={40} /> : <Mic size={40} />}</button>
      {waiting && <button className="kids-button" aria-label="녹음 취소" onClick={() => { stopAudio?.(); cancel() }}><X size={40} /></button>}
      {recording && !capturing && <button className="kids-button" disabled={completing} aria-label="내 목소리 듣기" onClick={() => play(recording)}><Play size={40} /></button>}
      {!capturing && <Next label="녹음 없이 소리 내어 말했어요" icon={<Check size={40} />} onClick={complete} />}
    </div>
    <p className="kids-sr" role="status">{waiting ? status === 'requesting' ? '마이크 허용을 기다려요. 엑스 단추로 취소해도 말할 수 있어요.' : '목소리를 준비하고 있어요.' : status === 'unavailable' ? '마이크 없이도 소리 내어 말해요.' : status === 'recording' ? '듣고 있어요…' : '목소리는 이 화면에서만 들어요.'}</p>
  </div>
}

function BookActivity({ activity, play, stopAudio, onComplete, onBookBegin, onBookPage }: Props & { activity: OfKind<'book'> }) {
  const [page, setPage] = useState(0)
  const currentPage = useRef(0)
  const [activeWord, setActiveWord] = useState<number | null>(null)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState(false)
  const [ready, setReady] = useState(!onBookBegin)
  const confirmed = useRef(new Set<number>())
  const readId = useRef<string | null>(null)
  const begun = useRef<Promise<void> | null>(null)
  const generation = useRef(0)
  useEffect(() => () => { generation.current += 1; begun.current = null }, [])
  const callbacks = useRef({ onBookBegin, onBookPage })
  callbacks.current = { onBookBegin, onBookPage }
  const pageCount = activity.pages.length
  const begin = useCallback(() => {
    readId.current ??= crypto.randomUUID()
    const epoch = generation.current
    if (!begun.current) {
      const pending = (callbacks.current.onBookBegin?.(readId.current) ?? Promise.resolve()).then(position => {
      if (epoch !== generation.current) return
      if (!position) return
      if (typeof position.readId !== 'string' || !Number.isInteger(position.pageIndex) || position.pageIndex < 0 || position.pageIndex >= pageCount) throw new Error('Invalid book position')
      readId.current = position.readId
      currentPage.current = position.pageIndex
      for (let index = 0; index < position.pageIndex; index++) confirmed.current.add(index)
      setPage(position.pageIndex)
      }).catch(error => { if (begun.current === pending) begun.current = null; throw error })
      begun.current = pending
    }
    return begun.current
  }, [pageCount])
  useEffect(() => { const epoch = generation.current; if (callbacks.current.onBookBegin) void begin().then(() => { if (epoch === generation.current) setReady(true) }).catch(() => { if (epoch === generation.current) setSaveError(true) }) }, [begin])
  const current = activity.pages[page]
  function turnPage(next: number) { stopAudio?.(); currentPage.current = next; setActiveWord(null); setPage(next) }
  const savingRef = useRef(false)
  async function forward() {
    if (savingRef.current) return
    const epoch = generation.current
    savingRef.current = true; setSaving(true); setSaveError(false)
    try {
      if (callbacks.current.onBookPage) {
        await begin()
        if (epoch !== generation.current) return
        setReady(true)
        const index = currentPage.current
        if (!confirmed.current.has(index)) { await callbacks.current.onBookPage(readId.current!, index); if (epoch !== generation.current) return; confirmed.current.add(index) }
      }
      if (currentPage.current < activity.pages.length - 1) turnPage(currentPage.current + 1)
      else { stopAudio?.(); await onComplete({ activityId: activity.id, kind: 'book', firstCorrect: null, assisted: false }) }
    } catch { if (epoch === generation.current) setSaveError(true) }
    finally { savingRef.current = false; if (epoch === generation.current) setSaving(false) }
  }
  return <div className="kids-book-scene kids-activity-board" data-book-ready={ready}>
    <div className="kids-book-frame"><div className="kids-book-picture" data-page={page}>
      {/* Authored local illustrations keep their intrinsic ratio. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={current.image} alt={current.imageAlt} />
      {current.hotspots.map((spot, index) => <button key={index} className={`kids-book-hotspot ${current.wordArt ? 'kids-book-word-card' : ''}`} data-active={activeWord === index} style={{ left: `${spot.x}%`, top: `${spot.y}%` }} onClick={() => { setActiveWord(index); play(current.words[spot.wordIndex].audio) }} aria-label={`${current.words[spot.wordIndex].word} 듣기`}>{current.wordArt && <Figure word={current.words[spot.wordIndex]} size={128} />}<Volume2 size={34} aria-hidden="true" /></button>)}
    </div></div>
    <div className="kids-tools"><button className="kids-button" disabled={page === 0 || saving || !ready} aria-label="앞 장면" onClick={() => { if (!savingRef.current && ready) turnPage(currentPage.current - 1) }}><ArrowRight className="kids-back-arrow" size={36} /></button><button className="kids-button" aria-label="이 장면 읽어 주기" onClick={() => { setActiveWord(null); play(current.audio) }}><Ear size={36} /></button><span className="kids-page-dots" aria-label={`${activity.pages.length}장 중 ${page + 1}장`}>{activity.pages.map((_, index) => <i key={index} data-active={index === page} />)}</span>
      <span aria-busy={saving}><Next onClick={forward} icon={saveError ? <RotateCcw size={44} /> : <ArrowRight size={44} />} /></span>
    </div>
    {saveError && <p className="kids-sr" role="alert">책 위치를 저장하지 못했어요. 다음 화살표로 다시 시도해요.</p>}
  </div>
}

export function KidsActivityView(props: Props) {
  const { activity } = props
  switch (activity.kind) {
    case 'listen': case 'initial': return <ChoiceActivity {...props} activity={activity} />
    case 'trace': return <TraceActivity {...props} activity={activity} />
    case 'repeat': return <RepeatActivity {...props} activity={activity} />
    case 'book': return <BookActivity {...props} activity={activity} />
  }
}
