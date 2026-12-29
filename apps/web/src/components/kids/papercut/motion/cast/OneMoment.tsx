// apps/web/src/components/kids/papercut/motion/cast/OneMoment.tsx
// 자라는 순간과 친구를 만나는 순간의 겉 — 앞의 MeetMoment 를 둘로 나눈 것. 고를 것이 없으니 단추는 하나(다음)다. 글도 시계도 재촉도 없다.
//   <GrowMoment from="pip" to={selfAt('pip', 2)} onEnd={…} />            섬 3 · 5 마침. 저장할 값은 없다(같은 아이다)
//   <FriendMoment hero="pip" friend={art} line={{audio,text}} onEnd={…} />  레벨 마침. mode="grow" grown={art2} 는 이미 만난 친구가 자라는 때
'use client'
import { useCallback, useEffect, useRef, useState } from 'react'
import { sfx, type SfxName } from '@/lib/play-content/sfx'
import { useKidsAudio } from '@/components/kids/useKidsAudio'
import { STAGE, type Fit, type HitBox } from '../castle/gate-scene'
import type { Who } from '../grow/cast'
import { PixiStage, type SceneContext, type SceneHandle } from '../PixiStage'
import type { AnyBuddy } from '../rig/sheet-buddy'
import { measureVoice, voiceWindowNow } from '../voice-window'
import { buildFriendScene } from './friend-scene'
import { buildGrowScene } from './grow-scene'
import type { Talk } from './moment-stage'
import '../castle/gate-bridge.css'

export type MomentLine = { audio: string; text: string }
type Handle = SceneHandle & { hit: HitBox; enter: (s: (n: string) => void) => Promise<void>; poke: (s: (n: string) => void) => void; done: (s: (n: string) => void) => Promise<void>; skip: () => void; tell: (t: Talk | null) => void }
type Common = { reduced?: boolean; /** 장면이 다 선 뒤의 한마디(배운 말만). 재지 못한 소리는 틀지 않는다 */ line?: MomentLine; onReady?: () => void; onEnd: () => void }
const sound = (n: string) => { sfx(n as SfxName) }

function One({ name, label, build, reduced = false, line, onReady, onEnd }: Common & { name: string; label: string; build: (ctx: SceneContext, onFit: (f: Fit) => void) => Promise<Handle> }) {
  const scene = useRef<Handle | null>(null), [fit, setFit] = useState<Fit>({ scale: 1, x: 0, y: 0 }), [open, setOpen] = useState(false), [stood, setStood] = useState(false), [words, setWords] = useState<string | null>(null), closed = useRef(false), alive = useRef(true), hushed = useRef(false), p = useRef({ onEnd, onReady, build }); p.current = { onEnd, onReady, build }
  const { play, stop } = useKidsAudio(6000), said = useRef(line).current
  useEffect(() => { alive.current = true; if (said) void measureVoice(said.audio); return () => { alive.current = false } }, [said])
  const hush = () => { if (hushed.current) return; hushed.current = true; scene.current?.tell(null); setWords(null); stop() }
  const speak = () => { const v = said ? voiceWindowNow(said.audio) : null; if (!said || hushed.current || !v || v.missing) return; let t0: number | null = null; setWords(said.text); scene.current?.tell({ now: () => (t0 === null ? -1 : (performance.now() - t0) / 1000), talk: v.talk ?? [[v.start, v.end]] }); void play(v.clip ?? said.audio, { rate: 1, onEnd: () => { if (alive.current && !hushed.current) { scene.current?.tell(null); setWords(null) } } }).then(() => { t0 = performance.now() }) }
  const mount = useCallback(async (ctx: SceneContext) => (scene.current = await p.current.build(ctx, setFit)), [])
  const finish = () => { if (closed.current) return; closed.current = true; hush(); setOpen(false); void (scene.current?.done(sound) ?? Promise.resolve()).then(() => { if (alive.current) p.current.onEnd() }) }
  const box = scene.current?.hit
  return (
    <div className="gb-root" data-moment={name} role="group" aria-label={label} style={stood ? undefined : { background: 'transparent' }}>
      <PixiStage name={`moment-${name}`} build={mount} reduced={reduced} onReady={() => { setStood(true); p.current.onReady?.(); void scene.current?.enter(sound).then(() => { if (alive.current) { setOpen(true); speak() } }) }} onFallback={() => { if (!closed.current) { closed.current = true; p.current.onEnd() } }} />
      {!open && !closed.current && <button type="button" className="gb-skip" aria-label="Skip" onClick={() => scene.current?.skip()} />}
      <div className="gb-stage" style={{ width: STAGE.w, height: STAGE.h, transform: `translate(${fit.x}px, ${fit.y}px) scale(${fit.scale})` }}>
        {open && box && <button type="button" className="gb-hit" aria-label="Say hello" style={{ left: box.x, top: box.y, width: box.w, height: box.h }} onClick={() => scene.current?.poke(sound)} />}
        {open && <button type="button" className="gb-start gb-yes" aria-label="Go" onClick={finish}><svg viewBox="0 0 100 100" aria-hidden="true"><path d="M28 52l16 17 30-36" /></svg></button>}
        <div className="gb-word" lang="en" aria-live="polite" data-on={words ? '' : undefined} style={{ whiteSpace: 'nowrap', fontSize: 56 }}>{words}</div>
      </div>
    </div>
  )
}
export function GrowMoment({ from, to, ...rest }: Common & { /** 지금 모습 */ from: Who; /** 자란 모습(selfAt) */ to: Who }) { return <One {...rest} name="grow" label="Growing up" build={(ctx, onFit) => buildGrowScene(ctx, { from, to, onFit })} /> }
export function FriendMoment({ hero, friend, grown, mode, tall, ...rest }: Common & { hero: Who; friend: AnyBuddy; grown?: AnyBuddy; mode?: 'meet' | 'grow'; tall?: number }) { return <One {...rest} name={mode === 'grow' ? 'friend-grow' : 'friend'} label="New friend" build={(ctx, onFit) => buildFriendScene(ctx, { hero, friend, grown, mode, tall, onFit })} /> }
