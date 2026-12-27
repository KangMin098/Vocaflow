// apps/web/src/components/kids/papercut/motion/blend/SoundMill.tsx
'use client'

import { useCallback, useEffect, useRef, useState, type ComponentType, type PointerEvent } from 'react'
import { X } from 'lucide-react'
import { useKidsAudio } from '@/components/kids/useKidsAudio'
import { PixiStage, type SceneContext } from '../PixiStage'
import { BlendRound, type BlendAttempt, type MillLesson } from './round'
import { buildMill, type Mill } from './mill'
import { board, inSocket, slots } from './mechanism'
import '../../fonts/play-fonts.css'
import styles from './blend.module.css'

type Phase = 'loading' | 'start' | 'busy' | 'choose' | 'retry' | 'done' | 'unavailable'
export type MillSource = { course: string; revision: string; activity: string }
export type MillCompletion = MillSource & {
  attempt: BlendAttempt; selectedWord: string; selectedClip: string; replays: number
  selectedClipEnded: true; completed: boolean; interrupted: false; demonstration: false; pendingAssessment: false
}
type MeaningExit = 'retry-mill' | 'skip' | 'unavailable' | 'done'
export type MillConnection = MillSource & {
  pendingAssessment: boolean
  Meaning: ComponentType<{ course: string; event: MillCompletion; onExit: (reason: MeaningExit) => void }>
}
type Props = { connection?: MillConnection; lesson?: MillLesson; onExit?: () => void; random?: () => number; onAttempt?: (value: BlendAttempt) => void }

export function SoundMill({ random, onAttempt, lesson, onExit, connection }: Props) {
  const [result, setResult] = useState<MillCompletion>()
  const replays = useRef(0)
  const resume = useRef<() => void>()
  const [phase, setPhase] = useState<Phase>('loading')
  const [reduced, setReduced] = useState<boolean>()
  const mill = useRef<Mill>()
  const game = useRef<BlendRound>()
  const { play, stop, clipProgress } = useKidsAudio(7000)
  const next = useRef<() => void>()
  const keyboard = useRef(false)
  const focus = useRef<HTMLButtonElement>(null)
  const drag = useRef<{ id: number; i: number; x: number; y: number; rect: DOMRect; moved: boolean }>()
  const suppress = useRef(false)
  const build = useCallback(async (ctx: SceneContext) => {
    const art = lesson ? [...new Set(lesson.flat().map(p => p.sheet!))]
      : ['/kids/media/letter-island/words-09.webp', '/kids/media/letter-island/words-10.webp']
    const p = await buildMill(ctx, art, clipProgress)
    mill.current = p
    p.show(new BlendRound(() => 0, lesson).pair)
    return p
  }, [lesson, clipProgress])
  const exit = useCallback(() => {
    game.current = undefined
    resume.current = undefined
    setResult(undefined)
    stop()
    next.current = undefined
    drag.current = undefined
    if (onExit) { onExit(); return }
    mill.current?.show(new BlendRound(() => 0, lesson).pair)
    setPhase('start')
  }, [stop, lesson, onExit])
  useEffect(() => {
    setReduced(window.matchMedia('(prefers-reduced-motion: reduce)').matches)
    const key = (e: KeyboardEvent) => {
      keyboard.current = true
      if (e.key === 'Escape' && game.current) exit()
    }
    const touch = () => { keyboard.current = false }
    const hide = () => { if (document.hidden && game.current) exit() }
    document.addEventListener('visibilitychange', hide)
    window.addEventListener('pagehide', exit)
    window.addEventListener('keydown', key)
    window.addEventListener('pointerdown', touch)
    return () => {
      game.current = undefined
      window.removeEventListener('pagehide', exit)
      document.removeEventListener('visibilitychange', hide)
      window.removeEventListener('keydown', key)
      window.removeEventListener('pointerdown', touch)
    }
  }, [exit])
  useEffect(() => { if (keyboard.current) focus.current?.focus({ preventScroll: true }) }, [phase])

  function say(r: BlendRound, clip: string, done: () => void) {
    if (game.current !== r) return
    const run = () => {
      if (game.current !== r) return
      next.current = undefined
      let settled = false
      setPhase('busy')
      void play(clip, { onEnd(ok) {
        if (settled || game.current !== r) return
        settled = true
        if (!ok) { next.current = run; setPhase('retry'); return }
        next.current = undefined
        done()
      } })
    }
    run()
  }
  function ask(r: BlendRound) {
    r.heard = false
    mill.current!.show(r.pair, r.misses >= 3 ? r.pair.indexOf(r.target) : undefined)
    say(r, r.target.audio, () => { r.heard = true; setPhase('choose') })
  }
  function start() {
    const r = new BlendRound(random, lesson)
    game.current = r
    replays.current = 0
    ask(r)
  }
  async function pick(i: number, dragged = false) {
    const r = game.current
    if (!r || drag.current || phase !== 'choose') return
    const selected = r.pair[i]
    const attempt = r.choose(i)
    if (!attempt) return
    setPhase('busy')
    onAttempt?.(attempt)
    const correct = attempt.picked === attempt.ask.goal
    await mill.current!.engage(i, dragged, correct)
    if (game.current !== r) return
    const proceed = async () => {
      if (game.current !== r) return
      if (correct) replays.current = 0
      if (!correct) await mill.current!.fold()
      if (game.current !== r) return
      if (!r.done) { ask(r); return }
      if (correct) setPhase('done')
      else {
        mill.current!.show(r.pair)
        const goal = r.pair.indexOf(r.target)
        await mill.current!.engage(goal, false, true)
        say(r, r.target.audio, () => setPhase('done'))
      }
    }
    say(r, selected.audio, () => {
      // 선택 결과를 끝까지 들은 시점에만 후속 장면을 연다. 시범 재생은 이 경로를 타지 않는다.
      if (!connection || connection.pendingAssessment !== false) { void proceed(); return }
      const { course, revision, activity } = connection
      resume.current = () => { void proceed() }
      setResult({
        course, revision, activity, attempt, selectedWord: selected.word, selectedClip: selected.audio,
        replays: replays.current, selectedClipEnded: true, completed: correct,
        interrupted: false, demonstration: false, pendingAssessment: false,
      })
    })
  }
  function grab(e: PointerEvent<HTMLButtonElement>, i: number) {
    if (!game.current?.heard || !e.isPrimary || e.button !== 0 || drag.current) return
    suppress.current = false
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = { id: e.pointerId, i, x: e.clientX, y: e.clientY,
      rect: e.currentTarget.parentElement!.getBoundingClientRect(), moved: false }
  }
  function move(e: PointerEvent<HTMLButtonElement>, release = false) {
    const d = drag.current
    if (!d || d.id !== e.pointerId) return
    d.moved ||= Math.hypot(e.clientX - d.x, e.clientY - d.y) >= 12
    const x = (e.clientX - d.rect.left) / d.rect.width
    const y = (e.clientY - d.rect.top) / d.rect.height
    if (d.moved) mill.current?.lift(d.i, x, y)
    if (!release) return
    drag.current = undefined
    suppress.current = d.moved || e.type !== 'pointerup'
    if (!suppress.current) return
    if (e.type === 'pointerup' && game.current && inSocket(game.current.pair[0].at, x, y)) void pick(d.i, true)
    else mill.current?.lift(d.i)
  }

  const r = game.current
  const Meaning = connection?.Meaning
  const control = phase === 'start' ? 'Play' : phase === 'done' ? (onExit ? 'Done' : 'Again') : phase === 'retry' ? 'Retry' : ''
  return <main className={styles.game} lang="en" aria-label="Sound mill">
    <div className={styles.stage} aria-hidden={result ? true : undefined}>
      {reduced !== undefined && <PixiStage name="sound-mill" build={build} reduced={reduced}
        onReady={() => setPhase('start')} onFallback={() => setPhase('unavailable')} />}
      {phase === 'choose' && r && <span id="sound-slot" hidden>
        {Array.from(r.pair[0].chunks ?? r.pair[0].word, (chunk, i) => i === r.pair[0].at ? 'blank' : chunk).join(' ')}
      </span>}
      {phase === 'choose' && r && r.pair.map((p, i) =>
        <button className={styles.gear} key={i} aria-label={p.letter} aria-describedby="sound-slot" type="button"
          style={{ left: slots[i] / board.w * 100 + '%', top: board.base / board.h * 100 + '%' }}
          ref={i === r.pair.findIndex((_, n) => r.enabled(n)) ? focus : undefined}
          disabled={!r.enabled(i)} data-hint={r.misses >= 2 && p === r.target}
          onPointerDown={e => grab(e, i)} onPointerMove={e => move(e)}
          onPointerUp={e => move(e, true)} onPointerCancel={e => move(e, true)}
          onLostPointerCapture={e => move(e, true)}
          onClick={e => { if (!e.detail || !suppress.current) void pick(i) }} />)}
      {control && <button type="button" data-finish={phase === 'done'} className={styles.go} ref={focus}
        onClick={() => phase === 'retry' ? next.current?.() : phase === 'done' && onExit ? exit() : start()}>{control}</button>}
      {phase === 'choose' && r && <button className={styles.listen} type="button" aria-label="Listen again"
        onClick={() => { if (r.heard && !drag.current) { replays.current++; ask(r) } }} />}
      {phase === 'unavailable' && <p role="alert">Sound mill unavailable</p>}
      {phase === 'loading' && <p role="status">…</p>}
    </div>
    {result && Meaning && <Meaning course={result.course} event={result} onExit={reason => {
      const again = resume.current
      if (!again || !r || game.current !== r) return
      resume.current = undefined
      setResult(undefined)
      if (reason === 'retry-mill' && !result.completed) again()
      else exit()
    }} />}
    {r && !onExit && <button type="button" className={styles.close} aria-label="Close" onClick={exit}><X /></button>}
  </main>
}
