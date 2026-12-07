// apps/web/src/components/kids/Activities.tsx
'use client'
import { useEffect, useRef, useState } from 'react'
import { ArrowRight, Check, Ear, Mic, Play, RotateCcw, Square, Volume2 } from 'lucide-react'
import { Figure } from '@/components/play-kid/Figure'
import type { KidsActivity, KidsAttempt } from './contracts'

type Props = { activity: KidsActivity; play: (src: string) => void; onComplete: (attempt: KidsAttempt) => void }
type OfKind<K extends KidsActivity['kind']> = Extract<KidsActivity, { kind: K }>

function Next({ onClick }: { onClick: () => void }) {
  return <button className="kids-button kids-next" aria-label="다음 활동" onClick={onClick}><ArrowRight size={44} /></button>
}

function ChoiceActivity({ activity, play, onComplete }: Props & { activity: OfKind<'listen'> | OfKind<'initial'> }) {
  const [mistakes, setMistakes] = useState(0)
  const [first, setFirst] = useState<boolean | null>(null)
  const [solved, setSolved] = useState(false)
  const answer = activity.kind === 'listen' ? activity.target.word : activity.answer
  function choose(value: string) {
    if (solved) return
    const correct = value === answer
    if (first === null) setFirst(correct)
    if (correct) { setSolved(true); play(activity.target.audio) }
    else { setMistakes(count => count + 1); play(activity.instructionAudio) }
  }
  return <div className="kids-choice-scene">
    <button className="kids-prompt" aria-label={activity.kind === 'listen' ? '낱말 다시 듣기' : `${activity.target.ko} 소리 듣기`} onClick={() => play(activity.target.audio)}>
      {activity.kind === 'listen' ? <Ear size={76} /> : <Figure word={activity.target} size={150} />}<Volume2 size={32} />
    </button>
    <div className="kids-choices">
      {activity.kind === 'listen' ? activity.choices.map(word => <button key={word.word} className={`kids-answer ${mistakes >= 2 && word.word === answer ? 'kids-hint' : ''}`} aria-label={word.ko} disabled={solved} onClick={() => choose(word.word)}><Figure word={word} size={145} />{solved && word.word === answer && <Check className="kids-correct" size={38} />}</button>) : activity.choices.map(choice => <button key={choice.letter} className={`kids-answer kids-letter ${mistakes >= 2 && choice.letter === answer ? 'kids-hint' : ''}`} aria-label={`글자 ${choice.letter}`} disabled={solved} onClick={() => choose(choice.letter)}>{choice.letter}{solved && choice.letter === answer && <Check className="kids-correct" size={38} />}</button>)}
    </div>
    <p className="kids-sr" role="status">{solved ? '찾았어요! 다음 화살표를 눌러요.' : mistakes ? '소리를 다시 듣고 골라 봐요.' : activity.instruction}</p>
    {solved && <Next onClick={() => onComplete({ activityId: activity.id, kind: activity.kind, firstCorrect: first, assisted: mistakes >= 2 })} />}
  </div>
}

function TraceActivity({ activity, play, onComplete }: Props & { activity: OfKind<'trace'> }) {
  const [paths, setPaths] = useState<string[]>([])
  const [cursor, setCursor] = useState({ x: 200, y: 150 })
  const drawing = useRef(false)
  const hasInput = paths.some(path => path.includes('L'))
  function drawWithKeyboard(event: React.KeyboardEvent<SVGSVGElement>) {
    const direction: Record<string, [number, number]> = { ArrowUp: [0, -10], ArrowDown: [0, 10], ArrowLeft: [-10, 0], ArrowRight: [10, 0] }
    const offset = direction[event.key]
    if (!offset) return
    event.preventDefault()
    const next = { x: Math.max(5, Math.min(395, cursor.x + offset[0])), y: Math.max(5, Math.min(295, cursor.y + offset[1])) }
    if (next.x === cursor.x && next.y === cursor.y) return
    setPaths(previous => [...previous, `M${cursor.x},${cursor.y} L${next.x},${next.y}`])
    setCursor(next)
  }
  function point(event: React.PointerEvent<SVGSVGElement>) {
    const bounds = event.currentTarget.getBoundingClientRect()
    return `${Math.round((event.clientX - bounds.left) / bounds.width * 400)},${Math.round((event.clientY - bounds.top) / bounds.height * 300)}`
  }
  return <div className="kids-trace-scene">
    <svg className="kids-trace-pad" viewBox="0 0 400 300" role="application" tabIndex={0} aria-label={`${activity.letter} 따라 그리기. 손이나 펜으로 그리거나 방향키로 붓을 움직여요.`} onKeyDown={drawWithKeyboard}
      onPointerDown={event => { if (!event.isPrimary && event.pointerType !== 'mouse') return; drawing.current = true; event.currentTarget.setPointerCapture(event.pointerId); const start = point(event); setPaths(previous => [...previous, `M${start}`]) }}
      onPointerMove={event => { if (!drawing.current) return; const next = point(event); setPaths(previous => previous.map((path, index) => index === previous.length - 1 ? `${path} L${next}` : path)) }}
      onPointerUp={() => { drawing.current = false }} onPointerCancel={() => { drawing.current = false }}>
      <text x="200" y="240" textAnchor="middle" className="kids-trace-letter">{activity.letter}</text>
      {paths.map((path, index) => <path key={index} d={path} fill="none" stroke="#246fa8" strokeWidth="10" strokeLinecap="round" strokeLinejoin="round" />)}
      <circle className="kids-trace-cursor" cx={cursor.x} cy={cursor.y} r={9} fill="#ffd45f" stroke="#183e60" strokeWidth={3} aria-hidden="true" />
    </svg>
    <div className="kids-tools">
      <button className="kids-button" aria-label="글자 소리 듣기" onClick={() => play(activity.letterAudio)}><Volume2 size={36} /></button>
      <button className="kids-button" aria-label="지우고 다시 그리기" onClick={() => { setPaths([]); setCursor({ x: 200, y: 150 }) }}><RotateCcw size={36} /></button>
    </div>
    {hasInput && <Next onClick={() => onComplete({ activityId: activity.id, kind: 'trace', firstCorrect: null, assisted: false })} />}
  </div>
}

function RepeatActivity({ activity, play, onComplete }: Props & { activity: OfKind<'repeat'> }) {
  const [status, setStatus] = useState<'idle' | 'recording' | 'ready' | 'unavailable'>('idle')
  const [recording, setRecording] = useState<string | null>(null)
  const recorder = useRef<MediaRecorder | null>(null)
  const stream = useRef<MediaStream | null>(null)
  const objectUrl = useRef<string | null>(null)
  const alive = useRef(true)
  useEffect(() => { alive.current = true; return () => { alive.current = false; if (recorder.current?.state === 'recording') recorder.current.stop(); stream.current?.getTracks().forEach(track => track.stop()); if (objectUrl.current) URL.revokeObjectURL(objectUrl.current) } }, [])
  async function record() {
    if (status === 'recording') { recorder.current?.stop(); return }
    if (typeof MediaRecorder === 'undefined' || !navigator.mediaDevices?.getUserMedia) { setStatus('unavailable'); return }
    try {
      const media = await navigator.mediaDevices.getUserMedia({ audio: true })
      if (!alive.current) { media.getTracks().forEach(track => track.stop()); return }
      stream.current = media
      const mimeType = ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm'].find(type => MediaRecorder.isTypeSupported(type))
      const next = new MediaRecorder(media, mimeType ? { mimeType } : undefined)
      const chunks: Blob[] = []
      next.ondataavailable = event => { if (event.data.size) chunks.push(event.data) }
      next.onstop = () => {
        media.getTracks().forEach(track => track.stop())
        if (!alive.current) return
        if (objectUrl.current) URL.revokeObjectURL(objectUrl.current)
        const blob = new Blob(chunks, { type: next.mimeType })
        if (!blob.size) { setStatus('unavailable'); return }
        objectUrl.current = URL.createObjectURL(blob)
        setRecording(objectUrl.current); setStatus('ready')
      }
      next.onerror = () => { media.getTracks().forEach(track => track.stop()); if (alive.current) setStatus('unavailable') }
      recorder.current = next; next.start(); setStatus('recording')
    } catch { stream.current?.getTracks().forEach(track => track.stop()); if (alive.current) setStatus('unavailable') }
  }
  useEffect(() => {
    if (status !== 'recording') return
    const timer = window.setTimeout(() => { if (recorder.current?.state === 'recording') recorder.current.stop() }, 15000)
    return () => window.clearTimeout(timer)
  }, [status])
  return <div className="kids-repeat-scene">
    <button className="kids-picture" aria-label={`${activity.target.ko} 듣고 따라 말하기`} onClick={() => play(activity.target.audio)}><Figure word={activity.target} size={180} /><Volume2 size={36} /></button>
    <div className="kids-tools">
      <button className={`kids-button kids-record ${status === 'recording' ? 'kids-recording' : ''}`} onClick={record} aria-label={status === 'recording' ? '녹음 끝내기' : '내 목소리 녹음'}>{status === 'recording' ? <Square size={40} /> : <Mic size={40} />}</button>
      {recording && <button className="kids-button" aria-label="내 목소리 듣기" onClick={() => play(recording)}><Play size={40} /></button>}
      {status !== 'recording' && <button className="kids-button" aria-label="녹음 없이 소리 내어 말했어요" onClick={() => onComplete({ activityId: activity.id, kind: 'repeat', firstCorrect: null, assisted: false })}><Check size={40} /></button>}
    </div>
    <p className="kids-sr" role="status">{status === 'unavailable' ? '마이크 없이도 소리 내어 말해요.' : status === 'recording' ? '듣고 있어요…' : '목소리는 이 화면에서만 들어요.'}</p>
  </div>
}

function BookActivity({ activity, play, onComplete }: Props & { activity: OfKind<'book'> }) {
  const [page, setPage] = useState(0)
  const current = activity.pages[page]
  return <div className="kids-book-scene">
    <div className="kids-book-picture">
      {/* Authored local illustrations keep their intrinsic ratio. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={current.image} alt={current.imageAlt} />
      {current.hotspots.map((spot, index) => <button key={index} className="kids-book-hotspot" style={{ left: `${spot.x}%`, top: `${spot.y}%` }} onClick={() => play(current.words[spot.wordIndex].audio)} aria-label={`${current.words[spot.wordIndex].word} 듣기`}><Volume2 size={34} aria-hidden="true" /></button>)}
    </div>
    <div className="kids-tools"><button className="kids-button" disabled={page === 0} aria-label="앞 장면" onClick={() => setPage(value => value - 1)}><ArrowRight className="kids-back-arrow" size={36} /></button><button className="kids-button" aria-label="이 장면 읽어 주기" onClick={() => play(current.audio)}><Ear size={36} /></button><span className="kids-page-dots" aria-label={`${activity.pages.length}장 중 ${page + 1}장`}>{activity.pages.map((_, index) => <i key={index} data-active={index === page} />)}</span>
      <Next onClick={() => page < activity.pages.length - 1 ? setPage(value => value + 1) : onComplete({ activityId: activity.id, kind: 'book', firstCorrect: null, assisted: false })} />
    </div>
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
