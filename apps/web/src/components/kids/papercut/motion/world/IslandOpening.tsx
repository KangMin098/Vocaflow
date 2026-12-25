// apps/web/src/components/kids/papercut/motion/world/IslandOpening.tsx
// 새 섬이 열리는 순간 — 부모가 「지금 처음 열렸다」고 정한 때에만 띄운다. 무엇이 섬을 여는지는 여기서 정하지 않는다.
'use client'
import { useCallback } from 'react'
import { MomentShell, type MomentCommon, type ShellIO } from '../MomentShell'
import type { SceneContext } from '../PixiStage'
import { buildIslandScene, type IslandAssets } from './island-scene'

export function IslandOpening({ assets, island, length = 'full', ...rest }: MomentCommon & { assets: IslandAssets; /** 열린 섬의 그림(map-island-N) */ island: string; length?: 'full' | 'short' }) {
  const build = useCallback((ctx: SceneContext, io: ShellIO) => buildIslandScene(ctx, io, { assets, island }), [assets, island])
  return <MomentShell name="island-open" build={build} first={length === 'short' ? 'island-open-short' : 'island-open'} {...rest} />
}
