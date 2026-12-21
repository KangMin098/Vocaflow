// apps/web/src/components/kids/papercut/game-art/context.tsx
// 게임 그림 사용 여부를 화면 루트(PapercutRoot)가 한 번 정해 아래로 내려준다. 루트 밖(단독 테스트·옛 화면)은 false → 2차 SVG 원화.
'use client'
import { createContext, useContext } from 'react'
import { GAME_ASSETS, type GameAssetKey } from './assets.generated'
import { ART_KEYS } from './registry'

export const GameArtContext = createContext<boolean>(false)

export function useGameArtOn(): boolean {
  return useContext(GameArtContext)
}

export type GameAsset = { key: GameAssetKey; src: string; w: number; h: number }

/** 이름표로 그림 한 장 — 없으면 null(그 자리는 임시 SVG). */
export function gameAsset(key: string | null | undefined): GameAsset | null {
  if (!key) return null
  const a = (GAME_ASSETS as Record<string, { src: string; w: number; h: number }>)[key]
  return a ? { key: key as GameAssetKey, ...a } : null
}

/** 원화 이름(+변형) → 그림. 게임 그림이 꺼져 있거나 그림이 없으면 null. */
export function useArtRaster(name: string, variant?: string | number | null): GameAsset | null {
  const on = useGameArtOn()
  if (!on || variant === 'none') return null
  const map = ART_KEYS[name]
  if (!map) return null
  const key = map[String(variant ?? 'default')] ?? map.default
  return gameAsset(key)
}

/** 화면 배경·무대처럼 원화 컴포넌트가 아닌 층 — 켜져 있고 그림이 있을 때만. */
export function useLayer(key: string): GameAsset | null {
  const on = useGameArtOn()
  return on ? gameAsset(key) : null
}
