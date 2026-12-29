// apps/web/src/components/kids/papercut/motion/world/IslandOpening.tsx
// 새 섬이 열리는 순간 — 부모가 「지금 처음 열렸다」고 정한 때에만 띄운다. 무엇이 섬을 여는지는 여기서 정하지 않는다.
'use client'
import { useCallback } from 'react'
import { MomentShell, type MomentCommon, type ShellIO } from '../MomentShell'
import type { SceneContext } from '../PixiStage'
import { animeNow } from './anime'
import { buildArrival } from './arrival'
import { flagsBefore } from './flag-spots'
import { buildIslandScene, type FlagInput, type IslandAssets } from './island-scene'
import { buildPassageScene, type Gift, type PassageAssets, type PassageKind } from './passage-scene'

/** 지도의 섬 그림 이름에서 몇째 섬인지 */
const numberOf = (url?: string): number => Number(url?.match(/map-island-(\d)/)?.[1] ?? 1)
export function IslandOpening({ assets, island, length = 'full', ...rest }: MomentCommon & { assets: IslandAssets; /** 열린 섬의 그림(map-island-N) */ island: string; length?: 'full' | 'short' }) {
  const build = useCallback((ctx: SceneContext, io: ShellIO) => (animeNow() ? buildArrival(ctx, io, { kind: 'arrive', island: numberOf(island) }) : buildIslandScene(ctx, io, { assets, island })), [assets, island])
  return <MomentShell name="island-open" build={build} first={length === 'short' ? 'island-open-short' : 'island-open'} {...rest} />
}
/** 유닛을 마친 순간 — 그 섬의 길가에 깃발 하나가 꽂힌다(지도의 깃발과 같은 그림). 레벨의 여섯째면 깃발 여섯이 함께 나부낀다. */
export function UnitFlag({ assets, island, flag, length = 'full', ...rest }: MomentCommon & { assets: IslandAssets; island: string; flag: FlagInput; length?: 'full' | 'short' }) {
  const build = useCallback((ctx: SceneContext, io: ShellIO) => buildIslandScene(ctx, io, { assets, island, flag }), [assets, island, flag])
  const name = flagsBefore(flag.unitInLevel).levelEnds ? 'level-flags' : 'unit-flag'
  return <MomentShell name={name} build={build} first={length === 'short' ? `${name}-short` : name} captionTop={690} {...rest} />
}
/** 섬에서 섬으로: 떠남(leave) · 닿음(arrive) · 열린 바다(sea). from = 떠나는 섬의 그림, to = 다음 섬의 그림. 언제 어느 것을 트는지는 부모가 정한다 */
export function IslandPassage({ assets, kind, from, to, berthed, gift, length = 'full', ...rest }: MomentCommon & { assets: PassageAssets; kind: PassageKind; from?: string; to: string; berthed?: boolean; gift?: Gift; length?: 'full' | 'short' }) {
  const build = useCallback((ctx: SceneContext, io: ShellIO) => (animeNow() ? buildArrival(ctx, io, { kind, island: kind === 'leave' ? gift?.island ?? numberOf(from) : numberOf(to) }) : buildPassageScene(ctx, io, { assets, kind, from, to, berthed, gift })), [assets, berthed, from, gift, kind, to])
  return <MomentShell name={`passage-${kind}`} build={build} first={length === 'short' ? `${kind}-short` : kind} {...rest} />
}
