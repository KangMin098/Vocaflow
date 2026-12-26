// apps/web/src/components/kids/papercut/motion/world/IslandOpening.tsx
// 새 섬이 열리는 순간 — 부모가 「지금 처음 열렸다」고 정한 때에만 띄운다. 무엇이 섬을 여는지는 여기서 정하지 않는다.
'use client'
import { useCallback } from 'react'
import { MomentShell, type MomentCommon, type ShellIO } from '../MomentShell'
import type { SceneContext } from '../PixiStage'
import { flagsBefore } from './flag-spots'
import { buildIslandScene, type FlagInput, type IslandAssets } from './island-scene'

export function IslandOpening({ assets, island, length = 'full', ...rest }: MomentCommon & { assets: IslandAssets; /** 열린 섬의 그림(map-island-N) */ island: string; length?: 'full' | 'short' }) {
  const build = useCallback((ctx: SceneContext, io: ShellIO) => buildIslandScene(ctx, io, { assets, island }), [assets, island])
  return <MomentShell name="island-open" build={build} first={length === 'short' ? 'island-open-short' : 'island-open'} {...rest} />
}
/** 유닛을 마친 순간 — 그 섬의 길가에 깃발 하나가 꽂힌다(지도의 깃발과 같은 그림). 레벨의 여섯째면 깃발 여섯이 함께 나부낀다. */
export function UnitFlag({ assets, island, flag, length = 'full', ...rest }: MomentCommon & { assets: IslandAssets; island: string; flag: FlagInput; length?: 'full' | 'short' }) {
  const build = useCallback((ctx: SceneContext, io: ShellIO) => buildIslandScene(ctx, io, { assets, island, flag }), [assets, island, flag])
  const name = flagsBefore(flag.unitInLevel).levelEnds ? 'level-flags' : 'unit-flag'
  return <MomentShell name={name} build={build} first={length === 'short' ? `${name}-short` : name} captionTop={690} {...rest} />
}
