// apps/web/src/components/kids/papercut/motion/stamp/StampShop.tsx
'use client'

import { useCallback, useEffect, useRef, useState, type PointerEvent } from 'react'
import { X } from 'lucide-react'
import '../../fonts/play-fonts.css'
import { useKidsAudio } from '@/components/kids/useKidsAudio'
import { PixiStage, type SceneContext } from '../PixiStage'
import { StampRound, type StampAttempt, type StampLesson } from './orders'
import { board, buildPress, slots, type Press } from './press'
import styles from './stamp.module.css'

type Phase = 'loading' | 'start' | 'busy' | 'choose' | 'retry' | 'done' | 'unavailable'
type Props = { lesson?: StampLesson; onExit?: () => void; random?: () => number; onAttempt?: (value: StampAttempt) => void }

export function StampShop({ random, onAttempt, lesson, onExit }: Props) {
  const [phase, setPhase] = useState<Phase>('loading')
  const [reduced, setReduced] = useState<boolean>()
  const press = useRef<Press>()
  const game = useRef<StampRound>()
  const { play, stop, clipProgress } = useKidsAudio(7000)
  const next = useRef<() => void>()
  const keyboard = useRef(false)
  const focus = useRef<HTMLButtonElement>(null)
  const drag = useRef<{ id: number; i: number; x: number; y: number; rect: DOMRect; moved: boolean }>()
  const suppress = useRef(false)
  const build = useCallback(async (ctx: SceneContext) => {
    const art = lesson && [...new Set(lesson.pairs.flat().map(p => p.sheet!))]
    const p = await buildPress(ctx, art, lesson?.edge, clipProgress)
    press.current = p
    p.show(new StampRound(() => 0, lesson).pair, false)
    return p
  }, [lesson, clipProgress])
  const exit = useCallback(() => {
    stop()
    game.current = undefined
    next.current = undefined
    drag.current = undefined
    if (onExit) { onExit(); return }
    press.current?.show(new StampRound(() => 0, lesson).pair, false)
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

  function say(r: StampRound, clip: string, done: () => void) {
    if (game.current !== r) return
    const run = () => {
      setPhase('busy')
      void play(clip, { onEnd(ok) {
        if (game.current !== r) return
        if (!ok) { next.current = run; setPhase('retry'); return }
        next.current = undefined
        done()
      } })
    }
    run()
  }
  function ask(r: StampRound) {
    r.heard = false
    press.current!.show(r.pair)
    say(r, r.target.audio, () => { r.heard = true; setPhase('choose') })
  }
  function start() {
    const r = new StampRound(random, lesson)
    game.current = r
    ask(r)
  }
  async function pick(i: number, from = 0) {
    const r = game.current
    if (!r || drag.current || phase !== 'choose') return
    const selected = r.pair[i]
    const attempt = r.choose(i)
    if (!attempt) return
    setPhase('busy')
    onAttempt?.(attempt)
    const correct = attempt.picked === attempt.ask.goal
    await press.current!.stamp(i, from, correct)
    if (game.current !== r) return
    say(r, '/kids/media/letters/letter-' + selected.letter.toLowerCase() + '.wav', () =>
      say(r, selected.audio, async () => {
        if (!correct) await press.current!.fold()
        if (game.current !== r) return
        if (!r.done) { ask(r); return }
        if (correct) setPhase('done')
        else {
          press.current!.show(r.pair)
          const goal = r.pair.indexOf(r.target)
          await press.current!.stamp(goal, 0, true)
          say(r, r.target.audio, () => setPhase('done'))
        }
      }))
  }
  function grab(e: PointerEvent<HTMLButtonElement>, i: number) {
    if (!e.isPrimary || e.button !== 0 || drag.current) return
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
    const start = (d.y - d.rect.top) / d.rect.height
    const k = Math.min(1, Math.max(0, (start - y) / Math.max(.1, start - .51)))
    if (!release) { if (d.moved) press.current?.lift(d.i, k); return }
    drag.current = undefined
    suppress.current = d.moved || e.type !== 'pointerup'
    if (!suppress.current) return
    if (e.type === 'pointerup' && x >= .32 && x <= .68 && y >= .08 && y <= .56) void pick(d.i, k)
    else press.current?.lift(d.i, 0)
  }

  const r = game.current
  const control = phase === 'start' ? 'Play' : phase === 'done' ? (onExit ? 'Done' : 'Again') : phase === 'retry' ? 'Retry' : ''
  return <main className={styles.game} lang="en" aria-label={lesson?.edge === 'last' ? 'Last letter print shop' : 'First letter print shop'}>
    <div className={styles.stage}>
      {reduced !== undefined && <PixiStage name="stamp-shop" build={build} reduced={reduced}
        onReady={() => setPhase('start')} onFallback={() => setPhase('unavailable')} />}
      <span hidden id="stamp-edge">{lesson?.edge === 'last' ? 'Last letter' : 'First letter'}</span>
      {phase === 'choose' && r && r.pair.map((p, i) =>
        <button className={styles.stamp} key={i} aria-label={p.letter} aria-describedby="stamp-edge" type="button"
          style={{ left: slots[i] / board.w * 100 + '%' }}
          ref={i === r.pair.findIndex((_, n) => r.enabled(n)) ? focus : undefined}
          disabled={!r.enabled(i)} data-hint={r.misses >= 2 && p === r.target}
          onPointerDown={e => grab(e, i)} onPointerMove={e => move(e)}
          onPointerUp={e => move(e, true)} onPointerCancel={e => move(e, true)}
          onLostPointerCapture={e => move(e, true)}
          onClick={e => { if (!e.detail || !suppress.current) void pick(i) }} />)}
      {control && <button type="button" className={styles.go} ref={focus}
        onClick={() => phase === 'retry' ? next.current?.() : phase === 'done' && onExit ? exit() : start()}>{control}</button>}
      {phase === 'choose' && r && <button className={styles.listen} type="button" aria-label="Listen again"
        onClick={() => { if (r.heard && !drag.current) ask(r) }} />}
      {phase === 'unavailable' && <p role="alert">Print shop unavailable</p>}
      {phase === 'loading' && <p role="status">…</p>}
    </div>
    {r && !onExit && <button type="button" className={styles.close} aria-label="Close" onClick={exit}><X /></button>}
  </main>
}
