// apps/web/src/components/kids/papercut/motion/crane/CraneOrder.tsx
'use client'

import { useCallback, useEffect, useRef, useState, type PointerEvent } from 'react'

import { PixiStage, type SceneContext } from '../PixiStage'
import { bench, slots, height, width } from './cargo'
import { buildCrane, type Crane } from './crane-scene'
import { type Attempt, type CargoKind, type Word } from './orders'
import { Recordings } from './recordings'
import { tow } from './haul'
import { Round } from './round'
import styles from './crane.module.css'

type Preview = 'story' | 'transition'
type Phase = 'demo' | 'loading' | 'start' | 'busy' | 'choose' | 'silent' | 'done' | 'unavailable'
type Props = { firstKind?: CargoKind; previews?: boolean; random?: () => number; onAttempt?: (attempt: Attempt) => void; onExit?: () => void }

export function CraneOrder({ firstKind, random, onAttempt, onExit, previews = false }: Props) {
  const [reduced, setReduced] = useState<boolean>()
  const [phase, setPhase] = useState<Phase>('loading')
  const [speaking, setSpeaking] = useState(false)
  const [caption, setCaption] = useState<Word>()
  const [mark, setMark] = useState<number>()
  const stage = useRef<Crane>()
  const session = useRef<Round>()
  const preview = useRef<{ use: Preview }>()
  const player = useRef<Recordings>()
  const first = useRef<HTMLButtonElement>(null)
  const action = useRef<HTMLButtonElement>(null)
  const keyboard = useRef(false)
  const locked = useRef(false)
  const drag = useRef<{ slot: number; id: number; clientX: number; clientY: number; board: DOMRect }>()
  const moved = useRef(false)
  const build = useCallback(async (ctx: SceneContext) => {
    const scene = await buildCrane(ctx, previews)
    stage.current = scene
    return scene
  }, [previews])

  function stop() {
    drag.current = undefined
    preview.current = undefined
    session.current = undefined
    player.current?.close()
    player.current = undefined
  }
  useEffect(() => {
    setReduced(window.matchMedia('(prefers-reduced-motion: reduce)').matches)
    const key = () => { keyboard.current = true }
    const touch = () => { keyboard.current = false }
    window.addEventListener('keydown', key, true)
    window.addEventListener('pointerdown', touch, true)
    return () => {
      window.removeEventListener('keydown', key, true)
      window.removeEventListener('pointerdown', touch, true)
      stop()
    }
  }, [])
  useEffect(() => {
    if (phase === 'choose' && keyboard.current) first.current?.focus({ preventScroll: true })
    if (phase === 'done' || phase === 'silent' || (phase === 'start' && keyboard.current)) action.current?.focus({ preventScroll: true })
  }, [phase])

  async function play(round: Round, word: Word) {
    if (session.current !== round) return false
    const audio = player.current ??= new Recordings()
    // 다음 주문이나 짚는 자리를 먼저 그린 뒤, 그 말이 끝날 때까지 같은 그림을 유지한다.
    stage.current!.drawStill()
    setSpeaking(true)
    try {
      const ok = await audio.play(word)
      return ok && session.current === round
    } finally {
      if (session.current === round) setSpeaking(false)
    }
  }
  function busy() {
    locked.current = true
    setPhase('busy')
    setCaption(undefined)
    setMark(undefined)
  }
  function ready(next: Phase) {
    locked.current = false
    setPhase(next)
  }
  async function prompt(round: Round) {
    if (session.current !== round) return
    stage.current!.offer(round.choices.map(c => c.word), round.escort)
    if (await play(round, round.ask.say)) {
      round.heardEnd()
      stage.current!.waitForChoice()
      ready('choose')
    } else if (session.current === round) ready('silent')
  }
  function start() {
    if (!stage.current || locked.current) return
    busy()
    stage.current.reset()
    session.current = new Round(random, firstKind)
    void prompt(session.current)
  }

  // 개발 견본은 문제를 만들거나 학습 기록을 남기지 않는다.
  async function show(use: Preview) {
    const scene = stage.current
    if (!scene || locked.current) return
    stop()
    busy()
    setPhase('demo')
    const run = { use }
    preview.current = run
    if (use === 'story') {
      scene.reset()
      scene.offer(['two'])
      const audio = player.current = new Recordings()
      await Promise.all([audio.play('two'), new Promise(resolve => window.setTimeout(resolve, 860))])
      if (preview.current !== run) return
      await scene.pick(0, 1)
      if (preview.current !== run) return
    } else {
      scene.readyBoat(['red', 'blue'])
    }
    await scene.deliver(use)
    if (preview.current !== run) return
    stop()
    ready('start')
  }

  function skip() {
    const use = preview.current?.use
    if (!use) return
    stop()
    stage.current?.readyBoat(use === 'story' ? ['two'] : ['red', 'blue'])
    void stage.current?.deliver(use, true)
    ready('start')
  }

  function exit() {
    stop()
    setSpeaking(false)
    stage.current?.reset()
    setMark(undefined)
    setCaption(undefined)
    ready('start')
    onExit?.()
  }

  function grab(e: PointerEvent<HTMLButtonElement>, slot: number) {
    if (!e.isPrimary || e.button !== 0 || !e.buttons || locked.current || drag.current) return
    moved.current = false
    if (reduced) return
    const { pointerId: id, clientX, clientY, currentTarget } = e
    currentTarget.setPointerCapture(id)
    drag.current = { slot, id, clientX, clientY, board: currentTarget.parentElement!.getBoundingClientRect() }
  }
  function move(e: PointerEvent<HTMLButtonElement>) {
    const start = drag.current
    if (!start || start.id !== e.pointerId) return
    const { moved: changed, progress } = tow(start, e, start.board)
    if (changed) moved.current = true
    if (moved.current) stage.current?.haul(start.slot, progress)
  }
  function release(e: PointerEvent<HTMLButtonElement>) {
    const start = drag.current
    if (!start || start.id !== e.pointerId) return
    drag.current = undefined
    const drop = tow(start, e, start.board)
    if (e.type === 'pointerup' && !moved.current && !drop.moved) return // 짧은 누름은 click으로 한 번만
    moved.current = true
    const landed = e.type === 'pointerup' && drop.landed
    stage.current?.haul(start.slot, landed ? 1 : 0)
    if (landed) void pick(start.slot, true)
  }

  async function pick(slot: number, dragged = false) {
    const round = session.current, crane = stage.current
    if (!round || !crane || phase !== 'choose' || locked.current || drag.current) return
    const choice = round.choose(slot)
    if (!choice) return
    busy()
    const { result, bay, confirm } = choice
    let reviewedBay = -1
    onAttempt?.(result)
    await crane.pick(slot, bay, dragged)
    if (session.current !== round) return
    if (bay === null) {
      setMark(slot)
      await play(round, result.picked)
      if (session.current !== round) return
      if (round.done) {
        // 마지막 조작이 오답이면 주문을 한 번 짚고 닫는다. 추가 응답은 받지 않는다.
        setMark(1 - slot)
        await play(round, result.ask.say)
        if (session.current !== round) return
      }
      setMark(undefined)
    } else {
      // 두 배에 같은 짐이 있으면 한 번의 확인으로 같은 뜻 두 곳을 함께 짚는다.
      // 다시 들었거나 확인 녹음이 실패했다면 큰 배에서 한 번 더 들을 기회를 남긴다.
      const paired = bay === 'escort' && confirm ? round.cargo.indexOf(result.picked) : -1
      crane.highlight(bay, paired)
      setCaption(result.picked)
      if (confirm && !(round.done && round.cargo.length === 1)) {
        if (await play(round, result.picked)) reviewedBay = paired
      }
      if (session.current !== round) return
      crane.highlight(-1)
      setCaption(undefined)
    }
    if (session.current !== round) return
    // 마지막 조작까지 틀려 이번 배에 짐이 없다면 주문을 다시 들은 자리에서 끝낸다.
    if (round.done && !round.cargo.length) {
      ready('done')
      return
    }
    if (round.readyToSail) {
      for (const [i, word] of round.cargo.entries()) {
        if (i === reviewedBay) continue
        crane.highlight(i)
        setCaption(word)
        await play(round, word)
        if (session.current !== round) return
      }
      setCaption(undefined)
      await crane.deliver()
      if (session.current !== round) return
      if (onExit || !round.nextCart()) {
        ready('done')
        return
      }
      crane.reset()
    }
    await prompt(round)
  }

  const round = session.current
  const pad = (slot: number) => ({
    left: slots[slot] / width * 100 + '%', top: bench / height * 100 + '%',
  })
  const replay = phase === 'silent' || (phase === 'choose' && round?.replay)
  return <main className={styles.game} lang="en" aria-label="Crane orders"
    onKeyDown={e => { if (e.key === 'Escape' && (onExit || round || preview.current)) exit() }}>
    <div className={styles.harbor}>
      {reduced !== undefined && <PixiStage paused={speaking} className={styles.canvas} name="crane-order" reduced={reduced} build={build}
        onReady={() => ready('start')} onFallback={() => { stop(); ready('unavailable'); onExit?.() }} />}
      <div className={styles.board} data-boats={round?.escort}>
        {round?.choices.map((choice, i) => phase === 'choose' && <button
          key={i} type="button" aria-label={choice.word + ' cargo'}
          ref={i === round.choices.findIndex(c => c.enabled) ? first : undefined}
          className={styles.pad} data-hint={choice.hint} data-escort={round.escort} disabled={!choice.enabled}
          style={pad(i)} data-side={i}
          onPointerDown={e => grab(e, i)} onPointerMove={move}
          onPointerUp={release} onPointerCancel={release} onLostPointerCapture={release}
          onClick={e => { if (!e.detail || !moved.current) void pick(i) }} />)}
        {mark !== undefined && <div className={styles.mark}
          style={pad(mark)} data-side={mark} />}
        {caption && <strong className={styles.label}>{caption}</strong>}
        {replay && round && <button type="button" ref={action} className={styles.bird} aria-label="Listen again"
          onClick={() => { if (!locked.current && !drag.current) { busy(); void prompt(round) } }}>
          {phase === 'silent' && <span>Retry</span>}
        </button>}
      </div>
    </div>
    {phase === 'demo' && <button className={styles.skip} type="button" aria-label="Skip" onClick={skip} />}
    <div className={styles.controls}>
      {phase === 'loading' && <span role="status">…</span>}
      {phase === 'unavailable' && <span role="alert">Crane unavailable</span>}
      {(phase === 'start' || phase === 'done') &&
        <button type="button" ref={action} onClick={phase === 'done' && onExit ? exit : start} aria-label={phase === 'done' ? (onExit ? 'Done' : 'Play again') : 'Play'}>
          <span aria-hidden="true" className={styles.start}>{phase === 'done' ? (onExit ? 'Done' : 'Again') : 'Play'}</span></button>}
      {previews && (phase === 'start' || phase === 'done') && <>
        <button type="button" onClick={() => void show('story')}>Story</button>
        <button type="button" onClick={() => void show('transition')}>Sail</button>
      </>}
    </div>
    {!onExit && round && phase !== 'done' && <button type="button" className={styles.exit} aria-label="Close"
      onClick={exit}><span aria-hidden="true" className={styles.cross} /></button>}
  </main>
}

