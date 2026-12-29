// apps/web/src/components/kids/papercut/motion/castle/GateBridge.tsx
// 「성문 다리」 — 듣고, 다 들은 뒤 고르고, 고른 대로 된다. 장면은 PixiStage(WebGL), 누름과 글자는 DOM.
// 아이 화면에는 한국어가 없고, 글자는 맞힌 뒤에만 보인다. 재촉하는 말·남은 수·시간 제한이 없다.
'use client'
import { useCallback, useEffect, useRef, useState } from 'react'
import { sfx, type SfxName } from '@/lib/play-content/sfx'
import { playLength } from '../crane/recordings'
import { PixiStage } from '../PixiStage'
import { GateRound, SPEECH_END_MS, type Answer, type AskKind, type AskView, type Say, type Slot } from './gate-logic'
import { buildGateScene, STAGE, type Fit, type GateAssets, type GateSceneHandle, type HitBox } from './gate-scene'
import { PlayTier } from '../play/PlayTier'
import './gate-bridge.css'

export type GateBridgeProps = {
  assets: GateAssets & { hornbird: string }
  /** 낱말 소리 파일(검증된 녹음만). 없으면 던진다 → 그 자리는 소리 없이 글자를 보여 주지 않고 놀이를 열지 않는다 */
  loadClip: (say: Say) => Promise<ArrayBuffer>
  seed: number
  firstKind?: AskKind
  onUnavailable?: () => void
  reduced?: boolean
  onDone?: (answers: Answer[]) => void
}
type Phase = 'loading' | 'ready' | 'watch' | 'listen' | 'choose' | 'act' | 'rest' | 'error'

export function GateBridge({ assets, loadClip, seed, firstKind, reduced = false, onDone, onUnavailable }: GateBridgeProps) {
  const [phase, setPhase] = useState<Phase>('loading')
  useEffect(() => { if (phase === 'error') onUnavailable?.() }, [phase, onUnavailable])
  const [fit, setFit] = useState<Fit>({ scale: 1, x: 0, y: 0 })
  const [hits, setHits] = useState<HitBox[]>([])
  const [word, setWord] = useState<Say | null>(null)
  const [speaking, setSpeaking] = useState(false)
  const scene = useRef<GateSceneHandle | null>(null)
  const round = useRef(new GateRound(seed, firstKind))
  const view = useRef<AskView | null>(null)
  const audio = useRef<{ ctx: AudioContext; clips: Map<Say, AudioBuffer> } | null>(null)
  const raw = useRef<Map<Say, ArrayBuffer>>(new Map())
  const speakingRef = useRef(false)
  const alive = useRef(true)
  const plays = useRef(0)
  const [stageReady, setStageReady] = useState(false)
  const [clipsReady, setClipsReady] = useState(false)
  const done = useRef(onDone); done.current = onDone

  useEffect(() => {
    alive.current = true
    const all = Object.keys(SPEECH_END_MS) as Say[]
    Promise.all(all.map(async s => { raw.current.set(s, await loadClip(s)) })).then(() => { if (alive.current) setClipsReady(true) }, () => { if (alive.current) setPhase('error') })
    return () => { alive.current = false; void audio.current?.ctx.close().catch(() => undefined); audio.current = null }
  }, [loadClip])
  useEffect(() => { if (stageReady && clipsReady) setPhase(p => (p === 'loading' ? 'ready' : p)) }, [stageReady, clipsReady])

  // 앞서 잰 음절 길이로 선택을 열지 않는다. 재생이 멎은 경우에는 마침으로 복귀한다.
  const speak = useCallback(async (say: Say) => {
    const a = audio.current
    const buf = a?.clips.get(say)
    if (!a || !buf || !alive.current) return false
    speakingRef.current = true
    setSpeaking(true)
    let timer: number | undefined
    try {
      const play = async () => {
        if (a.ctx.state !== 'running') await a.ctx.resume()
        if (!alive.current || a !== audio.current || a.ctx.state !== 'running') return false
        const duration = playLength(buf)
        const src = a.ctx.createBufferSource()
        src.buffer = buf
        src.connect(a.ctx.destination)
        return new Promise<boolean>(resolve => {
          src.onended = () => {
            src.disconnect()
            resolve(a.ctx.state === 'running' && a === audio.current && !document.hidden)
          }
          src.start(0, 0, duration)
        })
      }
      return await Promise.race([play(), new Promise<false>(resolve => {
        timer = window.setTimeout(() => resolve(false), 7000)
      })])
    } catch {
      return false
    } finally {
      window.clearTimeout(timer)
      speakingRef.current = false
      if (alive.current) setSpeaking(false)
    }
  }, [])

  const listen = useCallback(async () => {
    const say = round.current.say()
    if (!say) return
    setPhase('listen')
    const heard = await speak(say)
    if (!alive.current) return
    if (!heard) { setPhase('error'); return }
    scene.current?.hint(round.current.hint())
    setPhase('choose')
  }, [speak])

  const next = useCallback(async () => {
    const v = round.current.view()
    const s = scene.current
    if (!s) return
    view.current = v
    setHits([])
    if (v) {
      setPhase('watch')
      const boxes = await s.ask(v)
      if (!alive.current) return
      setHits(boxes)
      await listen()
      return
    }
    setPhase('watch')
    const heard = round.current.heard()
    await s.play('castle-wakes', { say: n => { setWord(heard[n]); void speak(heard[n]) }, sound: n => sfx(n as SfxName) })
    if (!alive.current) return
    setWord(null)
    setPhase('rest')
    done.current?.(round.current.answers)
  }, [listen, speak])

  const begin = useCallback(async () => {
    const s = scene.current
    if (!s) return
    setPhase('watch')
    if (!audio.current) {
      const ctx = new AudioContext()
      const clips = new Map<Say, AudioBuffer>()
      audio.current = { ctx, clips }
      void ctx.resume().catch(() => undefined)
      await Promise.all([...raw.current].map(async ([say, data]) => { clips.set(say, await ctx.decodeAudioData(data.slice(0))) }))
    }
    plays.current++
    await s.play('bridge-falls', { say: () => undefined, sound: n => sfx(n as SfxName) })
    if (alive.current) await next()
  }, [next])

  const pick = useCallback(async (slot: Slot) => {
    const v = view.current, s = scene.current
    if (phase !== 'choose' || !v || !s) return
    setPhase('act'); setHits([])
    sfx('tap')
    const answer = round.current.pick(slot, true)
    await s.act(v, slot, answer.right, { sound: n => sfx(n as SfxName), reveal: async () => { setWord(answer.ask); await speak(answer.ask); await new Promise(r => setTimeout(r, 260)) } })
    if (!alive.current) return
    setWord(null)
    await next()
  }, [next, phase, speak])

  const build = useCallback(async (ctx: Parameters<typeof buildGateScene>[0]) => {
    const h = await buildGateScene(ctx, { assets, listening: () => speakingRef.current, onFit: setFit })
    scene.current = h
    return h
  }, [assets])

  return (
    <div className="gb-root" data-phase={phase}>
      <PixiStage name="gate-bridge" build={build} reduced={reduced} onReady={() => setStageReady(true)} onFallback={() => setPhase('error')} />
      <PlayTier place="castle" />
      <div className="gb-stage" style={{ width: STAGE.w, height: STAGE.h, transform: `translate(${fit.x}px, ${fit.y}px) scale(${fit.scale})` }}>
        {hits.map((h, i) => view.current?.only !== undefined && view.current.only !== i ? null : (
          <button key={i} type="button" className="gb-hit" data-slot={i} aria-label={`Choice ${i + 1}`} disabled={phase !== 'choose'} style={{ left: h.x, top: h.y, width: h.w, height: h.h }} onClick={() => void pick(i as Slot)} />
        ))}
        {phase !== 'loading' && phase !== 'ready' && phase !== 'rest' && phase !== 'error' && (
          <button type="button" className="gb-bird" data-speaking={speaking || undefined} aria-label="Listen again" disabled={phase !== 'choose'} onClick={() => void listen()}>
            <i /><i />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={assets.hornbird} alt="" draggable={false} />
          </button>
        )}
        <div className="gb-word" aria-live="polite" data-on={word ? '' : undefined}>{word}</div>
      </div>
      {phase === 'watch' && plays.current >= 1 && <button type="button" className="gb-skip" aria-label="Skip" onClick={() => scene.current?.skip()} />}
      {phase === 'ready' && (
        <button type="button" className="gb-start" aria-label="Play" onClick={() => void begin().catch(() => { if (alive.current) setPhase('error') })}>
          <svg viewBox="0 0 100 100" aria-hidden="true"><path d="M36 24 L78 50 L36 76 Z" /></svg>
        </button>
      )}
    </div>
  )
}
