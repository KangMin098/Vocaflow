// apps/web/src/components/kids/papercut/motion/MomentShell.tsx
// 짧은 연출 하나를 띄우는 층(기계 · 섬 열림이 같이 쓴다) — 말 자막, 건너뛰기, 누름 자리, 말이 끝나기를 기다림.
// 저장·보상·금화를 만들지 않는다. 들려줄 말은 부모가 넘긴 검증된 녹음뿐이고, 없으면 소리 없이 그림만 움직인다.
'use client'
import { leadName } from '@/lib/play-world/friends/hero-looks'
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { sfx, type SfxName } from '@/lib/play-content/sfx'
import type { Fit, HitBox } from './castle/gate-scene'
import { STAGE } from './castle/gate-scene'
import type { SpokenLine } from './castle/PaperMoment'
import { leadNow } from './grow/growth'
import { placeHoldStill } from './hold-still'
import type { VoiceWindow } from './voice-window'
import { PixiStage, type SceneContext, type SceneHandle } from './PixiStage'
import './castle/gate-bridge.css'

export type ShellHooks = { say: () => void; sound: (name: string) => void }
export type ShellHandle = SceneHandle & {
  play: (sequence: string, hooks: ShellHooks) => Promise<void>
  skip: () => void
  /** 아이가 누를 자리(기다리는 연출만) */
  hit?: HitBox
  /** 이 장면이 실제로 꺼내 쓴 그림 이름 */
  used: () => string[]
}
export type ShellIO = { listening: () => boolean; onFit: (fit: Fit) => void; /** 이 낱말의 목소리가 나는 때(voice-window) */ voice?: () => VoiceWindow | null }
export type MomentCommon = {
  /** 그 순간의 영어. 검증된 녹음이 없으면 넘기지 않는다 */
  line?: SpokenLine
  reduced?: boolean
  /** 참인 동안은 첫 그림만 그려 두고 기다린다(전환이 걷힌 뒤 시작) */
  hold?: boolean
  onReady?: () => void
  onEnd: () => void
  onUsed?: (names: string[]) => void
}

/** first 를 틀고, afterTap 이 있으면 아이가 누를 때까지 기다렸다가 튼다(재촉하지 않는다) */
export function MomentShell({ name, build, first, afterTap, tapLabel = 'Go', afterLine, captions = true, captionTop, overlay, line, reduced = false, hold = false, onReady, onEnd, onUsed }: MomentCommon & {
  name: string
  build: (ctx: SceneContext, io: ShellIO) => Promise<ShellHandle>
  first: string | null
  afterTap?: string
  tapLabel?: string
  /** 말이 다 끝난 뒤에 트는 연출(기차가 떠남) */
  afterLine?: string
  /** 거짓이면 위쪽 자막을 띄우지 않는다(글이 장면 안에 이미 있을 때) */
  captions?: boolean
  /** 자막의 세로 자리(장면 좌표). 없으면 위쪽 */
  captionTop?: number
  /** 장면 좌표(1280×800) 위에 얹는 글자 */
  overlay?: ReactNode
}) {
  const scene = useRef<ShellHandle | null>(null)
  const [fit, setFit] = useState<Fit>({ scale: 1, x: 0, y: 0 })
  const [text, setText] = useState<string | null>(null)
  const [waiting, setWaiting] = useState(false)
  const [ready, setReady] = useState(false)
  const started = useRef(false), talking = useRef(false), alive = useRef(true), speaking = useRef<Promise<void> | null>(null)
  const holding = useRef(hold), dropStill = useRef<() => void>(() => undefined); holding.current = hold
  const p = useRef({ line, onEnd, onUsed, onReady, build }); p.current = { line, onEnd, onUsed, onReady, build }
  useEffect(() => { alive.current = true; return () => { alive.current = false } }, [])
  const hooks = useRef<ShellHooks>({
    sound: n => { if (!(talking.current && p.current.line?.voice?.())) sfx(n as SfxName) }, // 낱말이 들리는 동안에는 효과음을 얹지 않는다
    say: () => {
      const l = p.current.line
      if (!l) return
      setText(l.text); talking.current = true
      speaking.current = l.play().catch(() => undefined).then(() => { talking.current = false })
    },
  })
  const run = useCallback(async (seq: string) => {
    await scene.current?.play(seq, hooks.current)
    await speaking.current // 말을 자르지 않는다
    if (afterLine && alive.current) await scene.current?.play(afterLine, hooks.current)
    if (!alive.current) return
    p.current.onUsed?.(scene.current?.used() ?? [])
    p.current.onEnd()
  }, [afterLine])
  useEffect(() => {
    if (!ready || hold || started.current) return
    started.current = true
    if (!afterTap) { void run(first ?? ''); return }
    void (first ? scene.current?.play(first, hooks.current) ?? Promise.resolve() : Promise.resolve()).then(() => { if (alive.current) setWaiting(true) })
  }, [afterTap, first, hold, ready, run])
  const mount = useCallback(async (ctx: SceneContext) => { const s = scene.current = await p.current.build(ctx, { listening: () => talking.current, onFit: setFit, voice: () => p.current.line?.voice?.() ?? null }); if (holding.current) dropStill.current = placeHoldStill(ctx); return s }, [])
  const hit = scene.current?.hit
  return (
    <div className="gb-root" data-moment={name} role="group" aria-label={leadName(leadNow())}>
      <PixiStage name={`moment-${name}`} build={mount} reduced={reduced} paused={hold} onDrawn={() => { if (!holding.current) dropStill.current() }} onReady={() => { setReady(true); p.current.onReady?.() }} onFallback={() => { p.current.onReady?.(); p.current.onEnd() }} />
      {!waiting && <button type="button" className="gb-skip" aria-label="Skip" onClick={() => scene.current?.skip()} />}
      <div className="gb-stage" style={{ width: STAGE.w, height: STAGE.h, transform: `translate(${fit.x}px, ${fit.y}px) scale(${fit.scale})` }}>
        {waiting && hit && afterTap && <button type="button" className="gb-hit" aria-label={tapLabel} style={{ left: hit.x, top: hit.y, width: hit.w, height: hit.h }} onClick={() => { setWaiting(false); void run(afterTap) }} />}
        <div className="gb-word" aria-live="polite" data-on={text && captions ? '' : undefined} style={{ whiteSpace: 'nowrap', ...(captionTop === undefined ? {} : { top: captionTop }) }}>{captions ? text : null}</div>
        {overlay}
      </div>
    </div>
  )
}
