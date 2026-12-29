// apps/web/src/components/kids/papercut/motion/post/ForestPost.tsx
'use client'

import { useCallback, useEffect, useRef, useState, type PointerEvent } from 'react'
import { ArrowRight, RotateCcw, X } from 'lucide-react'
import { PixiStage, type SceneContext } from '../PixiStage'
import { buildPost, destination, parcel, zone, type PostScene } from './scene'
import { PlayHero, PlayTier } from '../play/PlayTier'
import { PostRound, parse, type Attempt, type View } from './round'
import styles from './post.module.css'

type Phase = 'loading' | 'ready' | 'choose' | 'moving' | 'result' | 'unavailable'
type Props = { sessionId?: string; onAttempt?: (attempt: Attempt) => void }
const intro: View = { axis: 'recipient', item: 'letter', choices: ['post.give.him', 'post.give.them'], hint: null }
const position = (x: number, y: number, w: number, h: number) => ({
  left: x / 1536 * 100 + '%', top: y / 1024 * 100 + '%', width: w / 1536 * 100 + '%', height: h / 1024 * 100 + '%',
})

export function ForestPost({ sessionId, onAttempt }: Props) {
  const scene = useRef<PostScene>()
  const game = useRef<PostRound>()
  const count = useRef(0)
  const focus = useRef<HTMLButtonElement>(null)
  const keyboard = useRef(false)
  const drag = useRef<{ id: number; rect: DOMRect }>()
  const [phase, setPhase] = useState<Phase>('loading')
  const [result, setResult] = useState<Attempt>()
  const [reduced, setReduced] = useState<boolean>()
  const build = useCallback(async (ctx: SceneContext) => {
    const art = await buildPost(ctx)
    scene.current = art
    art.prepare(intro, true)
    return art
  }, [])
  const exit = useCallback(() => {
    drag.current = undefined
    game.current = undefined
    scene.current?.prepare(intro)
    setResult(undefined)
    setPhase('ready')
  }, [])
  useEffect(() => {
    setReduced(window.matchMedia('(prefers-reduced-motion: reduce)').matches)
    const key = (e: KeyboardEvent) => {
      keyboard.current = true
      if (e.key === 'Escape' && game.current) exit()
    }
    const pointer = () => { keyboard.current = false }
    const hide = () => { if (document.hidden && game.current) exit() }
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
  }, [exit])
  useEffect(() => { if (keyboard.current) focus.current?.focus({ preventScroll: true }) }, [phase])
  function next() {
    if (!game.current || game.current.done) {
      const id = sessionId ?? window.crypto.getRandomValues(new Uint32Array(1))[0]
      game.current = new PostRound('post/' + id + '/' + count.current++)
    } else game.current.advance()
    scene.current!.prepare(game.current.view())
    setResult(undefined)
    setPhase('choose')
  }
  async function select(i: number) {
    const round = game.current
    if (!round || phase !== 'choose' || drag.current) return
    const a = round.pick(i)
    if (!a) return
    setPhase('moving')
    onAttempt?.(a)
    await scene.current!.deliver(i)
    if (game.current !== round) return
    setResult(a)
    setPhase('result')
  }
  function down(e: PointerEvent<HTMLDivElement>) {
    if (!e.isPrimary || e.button !== 0 || drag.current || phase !== 'choose') return
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = { id: e.pointerId, rect: e.currentTarget.parentElement!.getBoundingClientRect() }
  }
  function move(e: PointerEvent<HTMLDivElement>) {
    const d = drag.current
    if (!d || e.pointerId !== d.id || !game.current) return
    const x = (e.clientX - d.rect.left) / d.rect.width * 1536
    const y = (e.clientY - d.rect.top) / d.rect.height * 1024
    if (e.type === 'pointermove') { scene.current?.drag(x, y); return }
    drag.current = undefined
    const i = destination(game.current.view(), x, y)
    if (i !== -1 && e.type === 'pointerup') void select(i)
    else scene.current?.drag(parcel.x, parcel.y)
  }

  const r = game.current, view = r?.view()
  const right = result && result.picked === result.ask.goal
  const picked = result && parse(result.picked)
  return <main lang="en" className={styles.game} aria-label="Forest post office">
    <div className={styles.stage}>
      {reduced !== undefined && <PixiStage name="forest-post" build={build} reduced={reduced}
        onReady={() => setPhase('ready')} onFallback={() => setPhase('unavailable')} />}
      <PlayTier place="post" />
      <PlayHero at={[9.5, 97, 30]} answer={result && phase === 'result' ? (right ? (result.hinted ? 'helped' : 'right') : 'again') : null} reduced={reduced} />
      {phase === 'loading' && <p role="status">…</p>}
      {phase === 'unavailable' && <p role="alert">Post office unavailable</p>}
      {phase === 'ready' && <button type="button" className={styles.start} ref={focus} onClick={next}>Play</button>}
      {r && <div className={styles.line} aria-live="polite">{r.ask.say}</div>}
      {phase === 'choose' && view && <>
        {view.choices.map((target, i) => {
          const { verb, who } = parse(target)
          const { x, y, w, h } = zone(view, i)
          const name = view.axis === 'recipient' ? (who === 'him' ? 'One friend' : 'Two friends')
            : (verb === 'give' ? 'Give' : 'Show')
          return <button type="button" className={styles.choice} aria-label={name}
            key={target} ref={i === 0 ? focus : undefined} style={position(x, y, w, h)}
            data-hint={i === view.hint} onClick={() => void select(i)} />
        })}
        <div aria-hidden="true" className={styles.item} style={position(parcel.x, parcel.y, 192, 182)}
          onPointerDown={down} onPointerMove={move} onPointerUp={move} onPointerCancel={move} onLostPointerCapture={move} />
      </>}
      {phase === 'result' && r && view && picked && <>
        {!right && <div role="status" className={styles.picked}>{view.axis === 'verb' ? picked.verb : picked.who}</div>}
        <button ref={focus} type="button" className={styles.next} onClick={next}>
          {right && !r.done ? <ArrowRight /> : <RotateCcw />}{r.done ? 'Again' : right ? 'Next' : 'Try again'}
        </button>
      </>}
      {r && <button type="button" className={styles.close} aria-label="Close" onClick={exit}><X /></button>}
    </div>
  </main>
}
