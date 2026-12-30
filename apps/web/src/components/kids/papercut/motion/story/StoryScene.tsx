// apps/web/src/components/kids/papercut/motion/story/StoryScene.tsx
// 콘티의 장면 하나 · 친구 책의 여닫기를 화면에 세우는 부품. 구현의 자리(FRIENDS_SCENE_COMPONENTS)에 그대로 꽂힌다: { scene, onEnd }.
// 누르면 다음 컷으로 간다(기다리게 하지 않는다). 대사는 영어 한 줄씩. 녹음은 부모가 onSay 로 들려준다. 세우지 못하면 조용히 끝난다.
'use client'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { Who } from '../grow/cast'
import { leadNow } from '../grow/growth'
import { PixiStage, type SceneContext, type SceneHandle } from '../PixiStage'
import { newHeroesOn } from '../rig/layered-art'
import { buildVoyage, voyageSeconds, type Voyage } from './voyage'
import { buildBook, type BookMode } from './book-scene'
import { afterFilm, sceneOf } from './cues'
import type { Playback } from './speech'
import { buildStory, type StoryLine } from './story-scene'

type Sound = 'swish' | 'lift' | 'chime' | 'tap' | 'finish'
type Common = { who?: Who; reduced?: boolean; paused?: boolean; listening?: () => boolean; onSound?: (n: Sound) => void; onReady?: () => void; onEnd: () => void }
const cover = { position: 'absolute', inset: 0 } as const
export function StoryScene({ scene, film = false, epilogue: includeEnding = true, who, reduced = false, paused, listening, playback, onSilence, onSay, onSound, onReady, onEnd }: Common & { /** 콘티의 장면 이름(i1-open …)을 가진 것이면 된다 */ scene: { id: string }; /** 바로 앞에 섬 마침 영상이 나왔다: 등불을 켜는 컷까지는 건너뛴다 */ film?: boolean; epilogue?: boolean; playback?: () => Playback | undefined; onSilence?: () => void; onSay?: (l: StoryLine) => void }) {
  const [epilogue, show] = useState<{ id: string; kind: Voyage } | null>(null)
  const plan = sceneOf(scene.id), hold = useRef<Awaited<ReturnType<typeof buildStory>> | null>(null), [line, setLine] = useState<StoryLine | null>(null), live = useRef({ listening, playback, onSilence, onSay, onSound, onEnd }), over = useRef(false); live.current = { listening, playback, onSilence, onSay, onSound, onEnd }
  useEffect(() => () => live.current.onSilence?.(), [plan])
  const end = useCallback(() => { if (!over.current) { over.current = true; live.current.onEnd() } }, [])
  useEffect(() => { over.current = false; if (!plan) end() }, [plan, end])
  const after = useCallback(() => {
    if (!includeEnding || !plan || plan.kind !== 'close' || !newHeroesOn()) return end()
    show({ id: plan.id, kind: plan.island === 6 ? 'sail' : 'diary' })
  }, [plan,end,includeEnding])
  const build = useCallback(async (ctx: SceneContext): Promise<SceneHandle> => (hold.current = await buildStory(ctx, { scene: plan!, playback: () => live.current.playback?.(), from: film ? afterFilm(plan!) : 0, who, listening: () => live.current.listening?.() ?? false, onSound: n => live.current.onSound?.(n), onEnd: after, onLine: l => { setLine(l); if (l) live.current.onSay?.(l); else live.current.onSilence?.() } })), [plan, film, who, after])
  if (!plan) return null
  if (epilogue?.id === plan.id) return <VoyageMoment key={epilogue.kind} kind={epilogue.kind} island={plan.island} who={who} reduced={reduced} paused={paused} onSound={onSound}
    onEnd={() => epilogue.kind === 'sail' ? show({ id: plan.id, kind: 'diary' }) : end()} />
  return <div data-story={scene.id} style={{ position: 'absolute', inset: 0, overflow: 'hidden', background: '#fdeed6' }}>
    <PixiStage key={scene.id} name={`story-${scene.id}`} style={cover} reduced={reduced} paused={paused} build={build} onReady={onReady} onFallback={end} />
    <button type="button" aria-label="Next" onClick={e => { e.stopPropagation(); hold.current?.next() }} style={{ ...cover, width: '100%', height: '100%', border: 0, padding: 0, background: 'transparent', cursor: 'pointer', WebkitTapHighlightColor: 'transparent' }} />
    {line && <p key={`${line.who}-${line.text}`} lang="en" aria-live="polite" style={{ position: 'absolute', left: '50%', bottom: '6%', transform: 'translateX(-50%)', width: 'max-content', maxWidth: '82%', boxSizing: 'border-box', margin: 0, padding: '10px 34px 16px', borderRadius: 26, background: '#fff8e6', color: '#3b3247', font: "700 clamp(24px, 4.4vmin, 44px)/1.25 var(--pc-font-read, 'Andika', sans-serif)", textAlign: 'center', textWrap: 'balance', boxShadow: '0 6px 0 rgba(75,42,60,.28)', pointerEvents: 'none' }}>{line.text}</p>}
  </div>
}
/** 친구 책의 여닫기: open 은 책의 첫 쪽 앞에, done 은 책을 마친 뒤에 */
export function BookMoment({ mode, friend, grown, who, reduced = false, paused, onSound, onReady, onEnd }: Common & { mode: BookMode; friend: string; grown?: boolean }) {
  const hold = useRef<Awaited<ReturnType<typeof buildBook>> | null>(null), live = useRef({ onSound, onEnd }), over = useRef(false); live.current = { onSound, onEnd }; useEffect(() => { over.current = false }, [mode, friend])
  const end = useCallback(() => { if (!over.current) { over.current = true; live.current.onEnd() } }, []), build = useCallback(async (ctx: SceneContext): Promise<SceneHandle> => (hold.current = await buildBook(ctx, { mode, friend, grown, who: who ?? leadNow(), onSound: n => live.current.onSound?.(n), onEnd: end })), [mode, friend, grown, who, end])
  return <div data-book-moment={mode} style={{ position: 'absolute', inset: 0, overflow: 'hidden', background: '#2c2146' }}>
    <PixiStage key={`${mode}-${friend}`} name={`book-${mode}`} style={cover} reduced={reduced} paused={paused} build={build} onReady={onReady} onFallback={end} />
    <button type="button" aria-label="Next" onClick={e => { e.stopPropagation(); hold.current?.skip() }} style={{ ...cover, width: '100%', height: '100%', border: 0, padding: 0, background: 'transparent', cursor: 'pointer', WebkitTapHighlightColor: 'transparent' }} />
  </div>
}

/** 승급 앞뒤를 감싸는 before/after와 섬 마침. 기록이나 채점에는 관여하지 않는다. */
export function VoyageMoment({ kind, island, who, reduced = false, paused, onSound, onReady, onEnd }: Common & { kind: Voyage; island: number }) {
  const live = useRef({ onSound, onEnd }), over = useRef(false)
  live.current = { onSound, onEnd }
  const end = useCallback(() => { if (!over.current) { over.current = true; live.current.onEnd() } }, [])
  const build = useCallback(async (ctx: SceneContext): Promise<SceneHandle> => {
    over.current = false
    const scene = await buildVoyage(ctx,kind,island,who ?? leadNow())
    let elapsed = 0, sounded = false
    return { ...scene, tick(dt,t) {
      elapsed += dt
      scene.tick(dt,t)
      if (!sounded && (reduced || elapsed >= (kind === 'after' ? .84 : .2))) {
        sounded = true
        live.current.onSound?.(kind === 'after' ? 'chime' : kind === 'diary' ? 'swish' : 'lift')
      }
      if (elapsed >= (reduced ? 1.8 : voyageSeconds[kind])) end()
    } }
  }, [kind,island,who,reduced,end])
  useEffect(() => { if (!newHeroesOn()) end() }, [end])
  if (!newHeroesOn()) return null
  return <div style={{ ...cover, background: '#362746' }}>
    <PixiStage key={kind} name={kind} style={cover} reduced={reduced} paused={paused} build={build} onReady={onReady} onFallback={end} />
    <button type="button" aria-label="Next" onClick={end} style={{ ...cover, width:'100%', height:'100%', border:0, background:'transparent' }} />
  </div>
}
