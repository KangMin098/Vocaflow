// apps/web/src/components/kids/papercut/game-art/context.tsx
// 게임 그림 사용 여부 — 두 겹이다.
//   1) 스위치(play_gameart): 화면 루트(PapercutRoot)가 한 번 정한다 → GameArtSwitchContext
//   2) 화면 단위: <ArtScene name> 이 「스위치 켬 + 그 화면의 그림 전부 통과」일 때만 켠다 → GameArtContext
// ArtScene 밖(감싸지 않은 화면·단독 테스트·옛 화면)은 언제나 false → 임시 SVG 전부. 한 화면에 두 스타일이 섞이지 않는다.
'use client'
import { createContext, useContext, type ReactNode } from 'react'
import { useHeroArt, useLeadWho } from '../motion/cast/hero-pose'
import { GAME_ASSETS, type GameAssetKey } from './assets.generated'
import { ART_KEYS } from './registry'
import { sceneReady, type ArtSceneName } from './scenes'

export const GameArtSwitchContext = createContext<boolean>(false)
export const GameArtContext = createContext<boolean>(false)
const SceneNameContext = createContext<ArtSceneName | null>(null)

/** 이 화면이 새 그림으로 그려지는가(스위치 켬 + 화면 그림 다 모임) */
export function useGameArtOn(): boolean {
  return useContext(GameArtContext)
}

/** 스위치 자체(화면 그림이 다 모였는지와 상관없이) */
export function useGameArtSwitch(): boolean {
  return useContext(GameArtSwitchContext)
}

export function useArtSceneName(): ArtSceneName | null {
  return useContext(SceneNameContext)
}

/** 화면 하나를 감싼다 — 그 화면의 그림이 다 모였을 때만 안쪽이 새 그림을 쓴다. */
export function ArtScene({ name, children }: { name: ArtSceneName; children: ReactNode }) {
  const on = useGameArtSwitch() && sceneReady(name)
  return (
    <SceneNameContext.Provider value={name}>
      <GameArtContext.Provider value={on}>{children}</GameArtContext.Provider>
    </SceneNameContext.Provider>
  )
}

/**
 * 이름이 바뀌어도 나무 모양이 그대로인 화면 감싸기 — name 이 null 이면 바깥 값을 그대로 이어 준다(안쪽이 다시 붙지 않는다).
 * 활동 틀(집 단추·발자국·달팽이·안내 핍)이 지금 떠 있는 게임 그림 화면(active-scene)을 따를 때 쓴다.
 */
export function FollowScene({ name, children }: { name: ArtSceneName | null; children: ReactNode }) {
  const parentOn = useContext(GameArtContext)
  const parentName = useContext(SceneNameContext)
  const sw = useGameArtSwitch()
  const on = name ? sw && sceneReady(name) : parentOn
  return (
    <SceneNameContext.Provider value={name ?? parentName}>
      <GameArtContext.Provider value={on}>{children}</GameArtContext.Provider>
    </SceneNameContext.Provider>
  )
}

/** 화면 뿌리 요소에 붙이는 표식 — 검사·CSS가 화면별 그림 상태를 읽는다. */
export function artSceneAttrs(name: ArtSceneName, on: boolean): Record<string, string> {
  return { 'data-art-scene': name, 'data-art-on': on ? 'on' : 'off' }
}

export type GameAsset = { key: GameAssetKey; src: string; w: number; h: number }

/** 이름표로 그림 한 장 — 없으면 null. 화면 스위치와 상관없는 순수 조회(그리기 전에는 useLayer 를 쓴다). */
export function gameAsset(key: string | null | undefined): GameAsset | null {
  if (!key) return null
  const a = (GAME_ASSETS as Record<string, { src: string; w: number; h: number }>)[key]
  return a ? { key: key as GameAssetKey, ...a } : null
}

/** 원화 이름(+변형) → 그림. 이 화면이 새 그림이 아니면 null. */
export function useArtRaster(name: string, variant?: string | number | null): GameAsset | null {
  const on = useShown(name), map = on && variant !== 'none' ? ART_KEYS[name] : undefined
  return useHeroArt([map ? gameAsset(map[String(variant ?? 'default')] ?? map.default) : null], name === 'PipFigure')[0]
}

/** 같은 원화의 여러 변형을 한꺼번에(핍 입 셋처럼 번갈아 보일 것을 미리 겹쳐 둘 때). 화면 그림 꺼짐이면 빈 배열. */
export function useArtRasters(name: string, variants: readonly string[] | undefined): GameAsset[] {
  const on = useShown(name), map = on ? ART_KEYS[name] : undefined
  return useHeroArt(map && variants?.length ? variants.map(v => gameAsset(map[v])).filter((a): a is GameAsset => !!a) : NOTHING, name === 'PipFigure') as GameAsset[]
}
const NOTHING: GameAsset[] = []
/** 새 그림을 쓰는 화면인가. 아직 아닌 화면에서도 아이가 고른 주인공이 핍으로 바뀌어 보이면 안 되니, 사람만은 그 주인공의 그림으로 그린다 */
function useShown(name: string): boolean {
  const on = useGameArtOn(), who = useLeadWho()
  return on || (name === 'PipFigure' && who !== 'pip')
}

/** 화면 배경·무대처럼 원화 컴포넌트가 아닌 층 — 이 화면이 새 그림일 때만. */
export function useLayer(key: string): GameAsset | null {
  const on = useGameArtOn()
  return on ? gameAsset(key) : null
}

/** 임시 SVG 화면 — 안쪽은 언제나 새 그림을 쓰지 않는다(그림이 다 모이지 않은 화면, 섬 2~6 같은 다른 화면). */
export function ArtOff({ children }: { children: ReactNode }) {
  return <GameArtContext.Provider value={false}>{children}</GameArtContext.Provider>
}
