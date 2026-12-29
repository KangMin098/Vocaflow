// apps/web/src/components/kids/PlayFriendsScenes.tsx
// 62차 6 — 말벗 이야기 장면 자리(섬 들어가기 · 레벨 마침 · 섬 마침). PLAY_FRIENDS 가 켜져 홈에 friends 가 올 때만 놓인다.
// - 장면 하나 = 영상(media.video) · D2 장면 컴포넌트(media.component → FRIENDS_SCENE_COMPONENTS) · 멈춘 그림(media.still) 가운데 있는 것.
// - 아이마다 한 번(이 기기) · 누르면 넘긴다 · 영상이 끝나거나 못 틀면 조용히 다음으로. media 가 없으면 뜨지 않는다 — 진행을 막지 않는다.
// - 지금 자리와 다음 레벨을 마치면 설 자리의 영상 · 그림을 하루 미리 받기(prefetchDay) 캐시에 받아 둔다.
// 아이 화면에는 한국어가 없다(대사 · 단추는 영어). 점수 · 횟수를 보이지 않는다.
'use client'
import { useEffect, useRef, useState, type ComponentType } from 'react'
import { deviceMemory } from '@/lib/play-device/hero-picks'
import { prefetchDay } from '@/lib/play-device/day-prefetch'
import { markSceneSeen, sceneMediaAhead, scenesToShow, seenScenes, type FriendsScene } from '@/lib/play-world/friends/scenes'
import type { WordFriendsView } from '@/lib/play-world/friends/friends'

export type SceneComponentProps = { scene: FriendsScene; onEnd: () => void }
/** D2 장면 컴포넌트 자리 — scenes.json 의 media.component 키로 찾는다. D2 는 여기에 한 줄씩 더한다 */
export const FRIENDS_SCENE_COMPONENTS: Record<string, ComponentType<SceneComponentProps>> = {}

/** 홈 말벗 모양에서 마친 레벨 수: 만난 말벗의 가장 높은 레벨(명단은 레벨마다 하나) */
export const levelsDoneOf = (view: WordFriendsView | undefined): number => (view ? view.friends.reduce((m, f) => Math.max(m, f.level), 0) : 0)

const cover = { position: 'fixed', inset: 0, zIndex: 72, display: 'grid', placeItems: 'center', alignContent: 'center', gap: 16, background: '#1f2a44', padding: 16, cursor: 'pointer' } as const

/** 이번에 띄울 장면 차례와 넘기기. 넘긴 장면은 곧바로 본 것으로 둔다 */
export function useFriendsScenes(childId: string | null, view: WordFriendsView | undefined, components: Record<string, ComponentType<SceneComponentProps>> = FRIENDS_SCENE_COMPONENTS) {
  const [queue, setQueue] = useState<FriendsScene[]>([])
  const levelsDone = levelsDoneOf(view)
  useEffect(() => {
    if (!childId || !view) { setQueue([]); return }
    // 컴포넌트 키만 있고 등록이 없으면 그 장면은 영상 · 그림이 있을 때만 남는다
    setQueue(scenesToShow(levelsDone, seenScenes(deviceMemory(), childId)).filter(s => s.media?.video || s.media?.still || (s.media?.component && components[s.media.component])))
    const ahead = sceneMediaAhead(levelsDone)
    if (ahead.length) void prefetchDay({ audio: [], pictures: ahead }).catch(() => {})
  }, [childId, view, levelsDone, components])
  const scene = queue[0] ?? null
  return { scene, onEnd: () => { if (childId && scene) markSceneSeen(deviceMemory(), childId, scene.id); setQueue(q => q.slice(1)) } }
}

export function FriendsSceneView({ scene, onEnd, components = FRIENDS_SCENE_COMPONENTS }: SceneComponentProps & { components?: Record<string, ComponentType<SceneComponentProps>> }) {
  const Custom = scene.media?.component ? components[scene.media.component] : undefined
  const [videoFailed, setVideoFailed] = useState(false)
  useEffect(() => { setVideoFailed(false) }, [scene.id])
  const video = scene.media?.video && !videoFailed ? scene.media.video : null
  const still = scene.media?.still
  // 영상을 못 틀고 그림도 없으면 조용히 넘긴다
  const quiet = useRef(false)
  useEffect(() => { if (!Custom && !video && !still && !quiet.current) { quiet.current = true; onEnd() } }, [Custom, video, still, onEnd])
  return <div role="dialog" aria-modal="true" aria-label="Story" data-friends-scene={scene.id} data-scene-kind={scene.kind} data-slot="friends-scene" style={cover} onClick={onEnd}>
    {Custom ? <Custom scene={scene} onEnd={onEnd} />
      : video ? <video src={video} poster={still} autoPlay muted playsInline preload="auto" style={{ width: 'min(96vw, 960px)', maxHeight: '70vh' }} onEnded={onEnd} onError={() => setVideoFailed(true)} />
      : still ? <img src={still} alt="" style={{ width: 'min(90vw, 720px)', height: 'auto' }} /> : null}
    {!Custom && scene.lines.length > 0 && <ul lang="en" style={{ listStyle: 'none', margin: 0, padding: 0, color: '#fff', fontSize: 22, textAlign: 'center' }}>
      {scene.lines.map((l, i) => <li key={i}>{l.text}</li>)}
    </ul>}
    <button type="button" className="kids-button" style={{ minWidth: 120, minHeight: 56, fontSize: 22 }} onClick={e => { e.stopPropagation(); onEnd() }}>Skip</button>
  </div>
}

/** 63차: 홈 덮개 차례 — 이야기 장면이 먼저, 장면이 모두 끝나야 말벗 만남(둘이 겹치지 않는다). 다른 덮개가 있으면 둘 다 기다린다 */
export function friendsOverlay({ scene, meet, blocked }: { scene: boolean; meet: boolean; blocked: boolean }): 'scene' | 'meet' | null {
  if (blocked) return null
  return scene ? 'scene' : meet ? 'meet' : null
}

/** 홈에 한 줄로 놓는 자리. 띄울 장면이 없으면 아무것도 그리지 않는다 */
export function FriendsScenes({ childId, view, hidden }: { childId: string | null; view: WordFriendsView | undefined; hidden?: boolean }) {
  const { scene, onEnd } = useFriendsScenes(childId, view)
  if (!scene || hidden) return null
  return <FriendsSceneView key={scene.id} scene={scene} onEnd={onEnd} />
}
