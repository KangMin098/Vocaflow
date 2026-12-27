// apps/web/src/components/kids/papercut/motion/castle-room/CastleRoom.tsx
'use client'

import { useCallback, useEffect, useRef, useState, type PointerEvent } from 'react'
import { useKidsAudio } from '@/components/kids/useKidsAudio'
import { boxClip } from '../day/course-game'
import { ArrowRight, RotateCcw, Volume2, X } from 'lucide-react'
import { PixiStage, type SceneContext } from '../PixiStage'
import { createRoom, type Playroom } from './scene'
import { arrangements, CastleRound, type Attempt, type BoxLesson, type Mode } from './round'
import { hit, origin, stage, tray, trayWidth, type Point } from './layout'
import styles from './castle.module.css'

type Phase = 'loading' | 'menu' | 'choose' | 'moving' | 'result' | 'listen' | 'retry' | 'unavailable'
type Props = { lesson?: BoxLesson; onExit?: () => void; sessionId?: string; onAttempt?: (attempt: Attempt) => void }

function point(e: PointerEvent, r: DOMRect): Point {
  return { x: (e.clientX - r.left) / r.width * 1536, y: (e.clientY - r.top) / r.height * 1024 }
}
function at(p: Point) { return { left: p.x / 1536 * 100 + '%', top: p.y / 1024 * 100 + '%' } }

export function CastleRoom({ sessionId, onAttempt, lesson, onExit }: Props) {
  const { play, stop } = useKidsAudio(7000)
  const room = useRef<Playroom>()
  const game = useRef<CastleRound>()
  const count = useRef(0)
  const focus = useRef<HTMLButtonElement>(null)
  const keyboard = useRef(false)
  const drag = useRef<{ id: number; rect: DOMRect }>()
  const [phase, setPhase] = useState<Phase>('loading')
  const [attempt, setAttempt] = useState<Attempt>()
  const [reduced, setReduced] = useState<boolean>()
  const build = useCallback(async (ctx: SceneContext) => {
    const scene = await createRoom(ctx)
    room.current = scene
    return scene
  }, [])
  const menu = useCallback(() => {
    drag.current = undefined
    game.current = undefined
    stop()
    if (onExit) { onExit(); return }
    room.current?.prepare()
    setAttempt(undefined)
    setPhase('menu')
  }, [onExit, stop])
  useEffect(() => {
    setReduced(window.matchMedia('(prefers-reduced-motion: reduce)').matches)
    const key = (e: KeyboardEvent) => {
      keyboard.current = true
      if (e.key === 'Escape' && game.current) menu()
    }
    const pointer = () => { keyboard.current = false }
    const hide = () => { if (document.hidden && game.current) menu() }
    window.addEventListener('keydown', key)
    window.addEventListener('pointerdown', pointer)
    window.addEventListener('pagehide', hide)
    document.addEventListener('visibilitychange', hide)
    return () => {
      game.current = undefined
      window.removeEventListener('keydown', key)
      window.removeEventListener('pointerdown', pointer)
      window.removeEventListener('pagehide', hide)
      document.removeEventListener('visibilitychange', hide)
    }
  }, [menu])
  useEffect(() => { if (keyboard.current) focus.current?.focus({ preventScroll: true }) }, [phase])
  function listen(round: CastleRound) {
    setPhase('listen')
    void play(boxClip(round.ask.tests[0]), { onEnd(ok) {
      if (game.current === round) setPhase(ok ? 'choose' : 'retry')
    } })
  }
  function next(mode: Mode) {
    if (!game.current || game.current.done) {
      const id = sessionId ?? window.crypto.getRandomValues(new Uint32Array(1))[0]
      game.current = new CastleRound(mode, 'castle/' + id + '/' + count.current++, lesson)
    } else game.current.advance()
    room.current!.prepare(game.current.layout())
    setAttempt(undefined)
    if (lesson) listen(game.current)
    else setPhase('choose')
  }
  async function pick(i: number, left = false) {
    const round = game.current
    if (!round || phase !== 'choose' || drag.current) return
    const value = round.pick(i, !!lesson)
    if (!value) return
    setPhase('moving')
    onAttempt?.(value)
    await room.current!.place(i, left)
    if (game.current !== round) return
    setAttempt(value)
    setPhase('result')
  }
  function down(e: PointerEvent<HTMLDivElement>) {
    if (!e.isPrimary || e.button !== 0 || drag.current || phase !== 'choose') return
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = { id: e.pointerId, rect: e.currentTarget.parentElement!.getBoundingClientRect() }
  }
  function move(e: PointerEvent<HTMLDivElement>) {
    const d = drag.current
    if (!d || d.id !== e.pointerId || !game.current) return
    const pos = point(e, d.rect)
    if (e.type === 'pointermove') { room.current?.drag(pos); return }
    drag.current = undefined
    const i = hit(game.current.layout(), pos)
    if (e.type === 'pointerup' && i >= 0) void pick(i, pos.y < 725 && pos.x < stage.x)
    else room.current?.drag(null)
  }
  const r = game.current, layout = r?.layout()
  const correct = attempt?.picked === attempt?.ask.goal
  const more = !lesson && r?.done && r.mode === 'toys'
  return <main className={styles.game} lang="en" aria-label="Castle room">
    <div className={styles.stage}>
      {reduced !== undefined && <PixiStage name="castle-room" build={build} reduced={reduced}
        onReady={() => setPhase('menu')} onFallback={() => setPhase('unavailable')} />}
      <div className={styles.line} aria-live="polite">
        {phase === 'loading' ? '…' : phase === 'unavailable' ? 'Room unavailable' : r?.ask.say ?? 'Castle room'}
      </div>
      {lesson && r && (phase === 'choose' || phase === 'retry') &&
        <button type="button" className={styles.replay} aria-label="Listen again" onClick={() => listen(r)}>
          <Volume2 />{phase === 'retry' && 'Retry'}
        </button>}
      {phase === 'menu' && lesson && <button type="button" className={styles.play} ref={focus} onClick={() => next('toys')}>Play</button>}
      {phase === 'menu' && !lesson && <>
        <button className={styles.start} ref={focus} type="button" onClick={() => next('toys')}>Toy box</button>
        <button className={styles.start} type="button" onClick={() => next('furniture')}>Furniture</button>
      </>}
      {phase === 'choose' && layout && <>
        {layout.choices.map((p, i) => <button type="button" key={p} ref={i === 0 ? focus : undefined}
          className={styles.choice} style={{ ...at(tray(layout.choices.length, i)), width: trayWidth(layout.choices.length) / 1536 * 100 + '%' }}
          aria-label={arrangements[layout.furniture].item + ' ' + p + ' the ' + layout.furniture}
          data-hint={layout.hint === i} onClick={() => void pick(i)} />)}
        <div className={styles.object} aria-hidden="true" style={at(origin)} onPointerDown={down}
          onPointerMove={move} onPointerCancel={move} onPointerUp={move} onLostPointerCapture={move} />
        <div aria-hidden="true" className={styles.board} onPointerUp={e => {
          if (e.isPrimary && !drag.current && e.button === 0) {
            const pos = point(e, e.currentTarget.parentElement!.getBoundingClientRect())
            void pick(hit(layout, pos), pos.x < stage.x)
          }
        }} />
      </>}
      {phase === 'result' && r && attempt && <>
        <div className={styles.word} role="status">{attempt.picked.split('.')[1]}</div>
        <button type="button" ref={focus} className={styles.next} onClick={() => r.done && onExit ? menu() : next(more ? 'furniture' : r.mode)}>
          {more || (correct && !r.done) ? <ArrowRight /> : <RotateCcw />}
          {r.done && onExit ? 'Done' : more ? 'Next room' : r.done ? 'Again' : correct ? 'Next' : 'Try again'}
        </button>
      </>}
      {r && !onExit && <button type="button" className={styles.close} aria-label="Close" onClick={menu}><X /></button>}
    </div>
  </main>
}
