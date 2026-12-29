// apps/web/src/components/kids/papercut/motion/castle/PaperMoment.tsx
// 큰 순간을 화면에 띄우는 층 — 유닛 마침 · 레벨 승급 · 깜짝 손님, 그리고 장면 전환.
// 저장·보상·금화를 만들지 않는다. 부모가 마친 유닛 수와 들려줄 말(검증된 녹음)을 넘긴다.
'use client'
import type { VoiceWindow } from '../voice-window'
import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react'
import { sfx, type SfxName } from '@/lib/play-content/sfx'
import { guardedCover } from '../guard'
import { placeHoldStill } from '../hold-still'
import { PixiStage } from '../PixiStage'
import { STAGE, type Fit, type GateAssets } from './gate-scene'
import { buildMomentScene, type MomentHandle, type MomentHooks, type MomentName } from './moment-scene'
import { buildTransitionScene, type TransitionHandle, type TransitionKind } from './transition-scene'
import './gate-bridge.css'

/** 그 순간 들려주고 보여 줄 영어. play 는 말이 끝나면 풀린다 */
export type SpokenLine = { text: string; play: () => Promise<void>; /** 목소리가 나는 때(잰 것이 있으면). 뜻 장면의 몸짓을 여기에 맞춘다 */ voice?: () => VoiceWindow | null }
export type PaperMomentProps = {
  name: MomentName
  assets: GateAssets
  /** 마친 유닛 수(이번 것까지) — 성은 여기서 다시 그린다 */
  unitsDone: number
  line: SpokenLine
  guestArt?: string
  length?: 'full' | 'short'
  reduced?: boolean
  /** 참인 동안은 첫 그림만 그려 두고 기다린다(전환이 걷힌 뒤 시작) */
  hold?: boolean
  onReady?: () => void
  onEnd: () => void
  /** 측정: 장면이 꺼내 쓴 그림 이름 */
  onUsed?: (names: string[]) => void
}

export function PaperMoment({ name, assets, unitsDone, line, guestArt, length = 'full', reduced = false, hold = false, onReady, onEnd, onUsed }: PaperMomentProps) {
  const scene = useRef<MomentHandle | null>(null)
  const [fit, setFit] = useState<Fit>({ scale: 1, x: 0, y: 0 })
  const [text, setText] = useState<string | null>(null)
  const [waiting, setWaiting] = useState(false)
  const [ready, setReady] = useState(false)
  const started = useRef(false)
  const speaking = useRef<Promise<void> | null>(null), talking = useRef(false), alive = useRef(true)
  const holding = useRef(hold), dropStill = useRef<() => void>(() => undefined); holding.current = hold
  const p = useRef({ line, onEnd, onUsed, onReady }); p.current = { line, onEnd, onUsed, onReady }
  useEffect(() => { alive.current = true; return () => { alive.current = false } }, [])

  const hooks = useRef<MomentHooks>({
    sound: n => sfx(n as SfxName),
    say: () => { setText(p.current.line.text); talking.current = true; speaking.current = p.current.line.play().catch(() => undefined).then(() => { talking.current = false }) },
  })
  const finish = useCallback(async () => {
    await speaking.current // 말을 자르지 않는다
    if (!alive.current) return
    p.current.onUsed?.(scene.current?.used() ?? [])
    p.current.onEnd()
  }, [])
  const start = useCallback(async () => {
    const s = scene.current
    if (!s) return
    if (name === 'guest') { await s.play('guest-comes', hooks.current); if (alive.current) setWaiting(true); return }
    await s.play(length === 'short' ? `${name}-short` : name, hooks.current)
    await finish()
  }, [finish, length, name])
  useEffect(() => { if (ready && !hold && !started.current) { started.current = true; void start() } }, [hold, ready, start])
  const open = useCallback(async () => { setWaiting(false); await scene.current?.play('guest-opens', hooks.current); await finish() }, [finish])
  const build = useCallback(async (ctx: Parameters<typeof buildMomentScene>[0]) => { const s = scene.current = await buildMomentScene(ctx, { assets, name, unitsDone, guestArt, listening: () => talking.current, onFit: setFit }); if (holding.current) dropStill.current = placeHoldStill(ctx); return s }, [assets, guestArt, name, unitsDone])

  return (
    <div className="gb-root" data-moment={name}>
      <PixiStage name={`moment-${name}`} build={build} reduced={reduced} paused={hold} onDrawn={() => { if (!holding.current) dropStill.current() }} onReady={() => { setReady(true); p.current.onReady?.() }} onFallback={() => { p.current.onReady?.(); p.current.onEnd() }} />
      {!waiting && <button type="button" className="gb-skip" aria-label="Skip" onClick={() => scene.current?.skip()} />}
      <div className="gb-stage" style={{ width: STAGE.w, height: STAGE.h, transform: `translate(${fit.x}px, ${fit.y}px) scale(${fit.scale})` }}>
        {waiting && scene.current && <button type="button" className="gb-hit" aria-label="Open" style={{ left: scene.current.guestHit.x, top: scene.current.guestHit.y, width: scene.current.guestHit.w, height: scene.current.guestHit.h }} onClick={() => void open()} />}
        <div className="gb-word" aria-live="polite" data-on={text ? '' : undefined} style={{ whiteSpace: 'nowrap' }}>{text}</div>
      </div>
    </div>
  )
}

export type PaperTransitionHandle = { run: (kind: TransitionKind, onCovered: () => void | Promise<void>) => Promise<void>; used: () => string[] }
/** 장면 위에 늘 얹어 두는 전환 층. 쉬는 동안은 그리지 않고 누름도 막지 않는다. */
export const PaperTransition = forwardRef<PaperTransitionHandle, { atlas: string; reduced?: boolean; onReady?: () => void }>(function PaperTransition({ atlas, reduced = false, onReady }, ref) {
  const scene = useRef<TransitionHandle | null>(null)
  const [on, setOn] = useState(false)
  const busy = useRef(false)
  const build = useCallback(async (ctx: Parameters<typeof buildTransitionScene>[0]) => (scene.current = await buildTransitionScene(ctx, { atlas })), [atlas])
  useImperativeHandle(ref, () => ({
    used: () => scene.current?.used() ?? [],
    async run(kind, onCovered) {
      const s = scene.current
      if (!s || busy.current) { await onCovered(); return } // 그림이 없으면 전환 없이 바로 넘어간다
      busy.current = true; setOn(true)
      try { await guardedCover(f => s.run(kind, f), onCovered) } finally { busy.current = false; setOn(false) }
    },
  }), [])
  return <div aria-hidden="true" style={{ position: 'absolute', inset: 0, zIndex: 40, visibility: on ? 'visible' : 'hidden', pointerEvents: on ? 'auto' : 'none' }}><PixiStage name="paper-transition" build={build} reduced={reduced} paused={!on} onReady={onReady} /></div>
})
