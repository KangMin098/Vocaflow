// apps/web/src/components/kids/papercut/motion/rail/WindRail.tsx
'use client'

import { useCallback, useEffect, useRef, useState, type PointerEvent } from 'react'
import { ArrowRight, RotateCcw, X } from 'lucide-react'
import { PixiStage, type SceneContext } from '../PixiStage'
import { buildEngine, buttonX, controlY, type Engine } from './engine'
import { PlayHero, PlayTier } from '../play/PlayTier'
import { RailRound, slots, travel, verbs, type Point, type RailAttempt, type Verb } from './round'
import styles from './rail.module.css'

type Phase = 'loading' | 'ready' | 'choose' | 'moving' | 'result' | 'unavailable'
type Props = { random?: () => number; onAttempt?: (attempt: RailAttempt) => void }
type Drag = { id: number; v: Verb; box: DOMRect; start: Point; moved: boolean }
function point(e: PointerEvent, box: DOMRect) {
  return { x: (e.clientX - box.left - box.width / 2) / box.width * 240,
    y: (e.clientY - box.top - box.height / 2) / box.height * 240 }
}
export function WindRail({ random, onAttempt }: Props) {
  const engine = useRef<Engine>()
  const round = useRef<RailRound>()
  const drag = useRef<Drag>()
  const suppress = useRef(false)
  const focus = useRef<HTMLButtonElement>(null)
  const keyboard = useRef(false)
  const [phase, setPhase] = useState<Phase>('loading')
  const [picked, setPicked] = useState<Verb>()
  const [reduced, setReduced] = useState<boolean>()
  const build = useCallback(async (ctx: SceneContext) => {
    const stage = await buildEngine(ctx)
    engine.current = stage
    stage.setUp(verbs)
    return stage
  }, [])
  const exit = useCallback(() => {
    drag.current = undefined
    round.current = undefined
    engine.current?.setUp(verbs)
    setPicked(undefined)
    setPhase('ready')
  }, [])
  useEffect(() => {
    setReduced(window.matchMedia('(prefers-reduced-motion: reduce)').matches)
    const key = (e: KeyboardEvent) => {
      keyboard.current = true
      if (e.key === 'Escape' && round.current) exit()
    }
    const pointer = () => { keyboard.current = false }
    const hide = () => { if (document.hidden && round.current) exit() }
    window.addEventListener('keydown', key)
    window.addEventListener('pointerdown', pointer)
    window.addEventListener('pagehide', exit)
    document.addEventListener('visibilitychange', hide)
    return () => {
      round.current = undefined
      window.removeEventListener('keydown', key)
      window.removeEventListener('pointerdown', pointer)
      window.removeEventListener('pagehide', exit)
      document.removeEventListener('visibilitychange', hide)
    }
  }, [exit])
  useEffect(() => {
    if (keyboard.current) focus.current?.focus({ preventScroll: true })
  }, [phase])
  function next() {
    if (!round.current || round.current.done) round.current = new RailRound(random)
    else round.current.advance()
    const r = round.current
    engine.current!.setUp(r.choices, r.misses >= 3 ? r.target : undefined)
    setPicked(undefined)
    setPhase('choose')
  }
  async function choose(v: Verb, from = 0) {
    const r = round.current
    if (!r || drag.current || phase !== 'choose') return
    const attempt = r.choose(v)
    if (!attempt) return
    setPhase('moving')
    setPicked(v)
    onAttempt?.(attempt)
    await engine.current!.drive(v, from)
    if (round.current === r) setPhase('result')
  }
  function down(e: PointerEvent<HTMLButtonElement>, v: Verb) {
    if (!e.isPrimary || e.button !== 0 || drag.current || !round.current?.enabled(v)) return
    suppress.current = false
    const box = e.currentTarget.getBoundingClientRect()
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = { id: e.pointerId, v, box, start: point(e, box), moved: false }
  }
  function move(e: PointerEvent<HTMLButtonElement>, release = false) {
    const d = drag.current
    if (!d || d.id !== e.pointerId) return
    const end = point(e, d.box)
    d.moved ||= Math.hypot(end.x - d.start.x, end.y - d.start.y) >= 16
    const t = travel(d.v, d.start, end)
    if (!release) {
      if (d.moved) engine.current?.preview(d.v, t)
      return
    }
    drag.current = undefined
    suppress.current = d.moved || e.type !== 'pointerup'
    if (e.type === 'pointerup' && d.moved && Math.abs(t) >= .48) void choose(d.v, t)
    else engine.current?.preview(d.v, 0)
  }

  const r = round.current
  const correct = picked === r?.target
  return <main className={styles.game} lang="en" aria-label="Wind railway">
    <div className={styles.stage}>
      {reduced !== undefined && <PixiStage name="wind-rail" build={build} reduced={reduced}
        onReady={() => setPhase('ready')} onFallback={() => setPhase('unavailable')} />}
      <PlayTier place="valley" />
      <PlayHero at={[10, 62, 27]} answer={r && phase === 'result' ? (correct ? (r.misses >= 2 ? 'helped' : 'right') : 'again') : null} reduced={reduced} />
      {phase === 'loading' && <p role="status">…</p>}
      {phase === 'unavailable' && <p role="alert">Railway unavailable</p>}
      {phase === 'ready' && <button className={styles.start} type="button" ref={focus} onClick={next}>Play</button>}
      {r && <div className={styles.word} aria-live="polite">{r.target}</div>}
      {phase === 'result' && r && picked && !correct &&
        <div role="status" className={styles.chosen}
          style={{ left: slots[r.choices.indexOf(picked)] / 1536 * 100 + '%' }}>{picked}</div>}
      {phase === 'choose' && r && r.choices.map((v, i) => r.enabled(v) &&
        <button key={v} type="button" className={styles.control} aria-label={v}
          ref={i === r.choices.findIndex(a => r.enabled(a)) ? focus : undefined}
          data-hint={r.misses >= 2 && v === r.target}
          style={{ left: buttonX(i, v) / 1536 * 100 + '%', top: controlY / 1024 * 100 + '%' }}
          onPointerDown={e => down(e, v)} onPointerMove={e => move(e)}
          onPointerUp={e => move(e, true)} onLostPointerCapture={e => move(e, true)}
          onPointerCancel={e => move(e, true)}
          onClick={e => { if (!e.detail || !suppress.current) void choose(v) }} />)}
      {phase === 'result' && r && <button ref={focus} type="button" className={styles.next}
        aria-label={r.done ? 'Again' : correct ? 'Next' : 'Try again'} onClick={next}>
        {correct && !r.done ? <ArrowRight /> : <RotateCcw />}
        {r.done ? 'Again' : correct ? 'Next' : 'Try again'}
      </button>}
      {r && <button type="button" className={styles.close} aria-label="Close" onClick={exit}><X /></button>}
    </div>
  </main>
}
