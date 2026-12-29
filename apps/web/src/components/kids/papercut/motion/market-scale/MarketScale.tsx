// apps/web/src/components/kids/papercut/motion/market-scale/MarketScale.tsx
'use client'

import { useCallback, useEffect, useRef, useState, type PointerEvent } from 'react'
import { ArrowRight, RotateCcw, X } from 'lucide-react'
import { PixiStage, type SceneContext } from '../PixiStage'
import { createStall, onScale, trayX, type Point, type Stall } from './scene'
import { PlayHero, PlayTier } from '../play/PlayTier'
import { label, plural, target, MarketRound, type Attempt, type Mode } from './round'
import styles from './market.module.css'

type Phase = 'loading' | 'menu' | 'choose' | 'moving' | 'result' | 'unavailable'
type Props = { sessionId?: string; onAttempt?: (attempt: Attempt) => void
  offer?: { mode: Mode; onExit: () => void } }

function point(e: PointerEvent, r: DOMRect): Point {
  return { x: (e.clientX - r.left) / r.width * 1536, y: (e.clientY - r.top) / r.height * 1024 }
}

export function MarketScale({ sessionId, onAttempt, offer }: Props) {
  const stall = useRef<Stall>()
  const game = useRef<MarketRound>()
  const count = useRef(0)
  const focus = useRef<HTMLButtonElement>(null)
  const keyboard = useRef(false)
  const drag = useRef<{ id: number; rect: DOMRect; origin: Point; slot: number; moved: boolean }>()
  const [phase, setPhase] = useState<Phase>('loading')
  const [attempt, setAttempt] = useState<Attempt>()
  const [reduced, setReduced] = useState<boolean>()
  const build = useCallback(async (ctx: SceneContext) => {
    const scene = await createStall(ctx)
    stall.current = scene
    return scene
  }, [])
  const onExit = offer?.onExit
  const menu = useCallback(() => {
    drag.current = undefined
    game.current = undefined
    if (onExit) { onExit(); return }
    stall.current?.prepare()
    setAttempt(undefined)
    setPhase('menu')
  }, [onExit])
  useEffect(() => {
    setReduced(window.matchMedia('(prefers-reduced-motion: reduce)').matches)
    const key = (e: KeyboardEvent) => {
      keyboard.current = true
      if (e.key === 'Escape' && (game.current || onExit)) menu()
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
  }, [menu, onExit])
  useEffect(() => { if (keyboard.current || onExit) focus.current?.focus({ preventScroll: true }) }, [phase, onExit])
  function next(mode: Mode) {
    if (!game.current || game.current.done) {
      const id = sessionId ?? window.crypto.getRandomValues(new Uint32Array(1))[0]
      game.current = new MarketRound(mode, 'market/' + id + '/' + count.current++)
    } else game.current.advance()
    stall.current!.prepare(game.current.layout())
    setAttempt(undefined)
    setPhase('choose')
  }
  async function pick(i: number) {
    const round = game.current
    if (!round || phase !== 'choose' || drag.current) return
    const value = round.pick(i)
    if (!value) return
    setPhase('moving')
    onAttempt?.(value)
    await stall.current!.weigh(i, value.picked === value.ask.goal)
    if (game.current !== round) return
    setAttempt(value)
    setPhase('result')
  }
  function down(e: PointerEvent<HTMLButtonElement>, slot: number) {
    if (!e.isPrimary || e.button !== 0 || drag.current || phase !== 'choose') return
    const rect = e.currentTarget.parentElement!.getBoundingClientRect()
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = { id: e.pointerId, rect, slot, origin: point(e, rect), moved: false }
  }
  function move(e: PointerEvent<HTMLButtonElement>) {
    const d = drag.current
    if (!d || d.id !== e.pointerId || !game.current) return
    const p = point(e, d.rect)
    if (Math.hypot(p.x - d.origin.x, p.y - d.origin.y) > 16) d.moved = true
    if (e.type === 'pointermove') {
      if (d.moved) stall.current?.drag(d.slot, p)
      return
    }
    drag.current = undefined
    if (e.type === 'pointerup' && (!d.moved || onScale(p))) void pick(d.slot)
    else stall.current?.drag(d.slot, null)
  }
  const r = game.current, layout = r?.layout()
  const correct = attempt?.picked === attempt?.ask.goal
  const more = !offer && r?.done && r.mode === 'fruit'
  const finished = offer && r?.done
  const chosen = layout?.choices.find(n => target(layout.kind, n) === attempt?.picked)
  return <main className={styles.game} lang="en" aria-label="Market scale">
    <div className={styles.stage}>
      {reduced !== undefined && <PixiStage name="market-scale" build={build} reduced={reduced}
        onReady={() => offer ? next(offer.mode) : setPhase('menu')} onFallback={() => setPhase('unavailable')} />}
      <PlayTier place="orchard" />
      <PlayHero at={[83, 69, 31]} answer={attempt && phase === 'result' ? (correct ? (attempt.hinted ? 'helped' : 'right') : 'again') : null} reduced={reduced} />
      <div className={styles.line} aria-live="polite">
        {phase === 'loading' ? '…' : phase === 'unavailable' ? 'Market unavailable' : r?.ask.say ?? 'Orchard market'}
      </div>
      {phase === 'menu' && <>
        <button className={styles.start} ref={focus} type="button" onClick={() => next('fruit')}>Fruit</button>
        <button className={styles.start} type="button" onClick={() => next('beans')}>Beans</button>
      </>}
      {phase === 'choose' && layout && layout.choices.map((n, i) =>
        <button type="button" key={n} ref={i === 0 ? focus : undefined} className={styles.choice}
          style={{ left: trayX(layout.choices.length, i) / 1536 * 100 + '%' }}
          aria-label={label(n) + ' ' + plural[layout.kind]} data-hint={layout.hint === i}
          onPointerDown={e => down(e, i)} onPointerMove={move} onPointerUp={move}
          onPointerCancel={move} onLostPointerCapture={move} onClick={e => { if (!e.detail) void pick(i) }} />)}
      {phase === 'result' && r && attempt && layout && chosen && <>
        <div className={styles.word} role="status">{label(chosen)} {plural[layout.kind]}</div>
        <button type="button" ref={focus} className={styles.next} onClick={() => finished ? menu() : next(more ? 'beans' : r.mode)}>
          {finished || more || (correct && !r.done) ? <ArrowRight /> : <RotateCcw />}
          {finished ? 'Done' : more ? 'Beans' : r.done ? 'Again' : correct ? 'Next' : 'Try again'}
        </button>
      </>}
      {(r || offer) && <button type="button" className={styles.close} aria-label="Close" onClick={menu}><X /></button>}
    </div>
  </main>
}
