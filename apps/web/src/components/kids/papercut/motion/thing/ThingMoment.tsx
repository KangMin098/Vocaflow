// apps/web/src/components/kids/papercut/motion/thing/ThingMoment.tsx
// RideWordScene(탈것) · SnackWordScene(먹을 것) · BeastWordScene(동물) · DoorWordScene(door) · TuneWordScene(소리 나는 것) · WearWordScene(입고 쓰는 것)
'use client'
import { useCallback } from 'react'
import { MomentShell, type MomentCommon, type ShellIO } from '../MomentShell'
import type { SceneContext } from '../PixiStage'
import { buildMealScene, type MealAssets } from './meal-scene'
import type { MealWord, BeastWord, RideWord, SnackWord, TuneWord, WearWord } from './parts'
import { buildTuneScene, buildWearScene, type TuneAssets, type WearAssets } from './play-scene'
import { buildBeastScene, buildDoorScene, buildRideScene, buildSnackScene, type BeastAssets, type DoorAssets, type RideAssets, type SnackAssets } from './thing-scene'

export function RideWordScene({ assets, word, ...rest }: MomentCommon & { assets: RideAssets; word: RideWord }) {
  const build = useCallback((ctx: SceneContext, io: ShellIO) => buildRideScene(ctx, io, { assets, word }), [assets, word])
  return <MomentShell name={`ride-${word}`} build={build} first="ride" {...rest} />
}
export function SnackWordScene({ assets, word, ...rest }: MomentCommon & { assets: SnackAssets; word: SnackWord }) {
  const build = useCallback((ctx: SceneContext, io: ShellIO) => buildSnackScene(ctx, io, { assets, word }), [assets, word])
  return <MomentShell name={`snack-${word}`} build={build} first="snack" {...rest} />
}
export function BeastWordScene({ assets, word, ...rest }: MomentCommon & { assets: BeastAssets; word: BeastWord }) {
  const build = useCallback((ctx: SceneContext, io: ShellIO) => buildBeastScene(ctx, io, { assets, word }), [assets, word])
  return <MomentShell name={`beast-${word}`} build={build} first="beast" {...rest} />
}
export function DoorWordScene({ assets, ...rest }: MomentCommon & { assets: DoorAssets }) {
  const build = useCallback((ctx: SceneContext, io: ShellIO) => buildDoorScene(ctx, io, { assets }), [assets])
  return <MomentShell name="door-door" build={build} first="door" {...rest} />
}
export function MealWordScene({ assets, word, ...rest }: MomentCommon & { assets: MealAssets; word: MealWord }) {
  const build = useCallback((ctx: SceneContext, io: ShellIO) => buildMealScene(ctx, io, { assets, word }), [assets, word])
  return <MomentShell name={`meal-${word}`} build={build} first="meal" {...rest} />
}
export function TuneWordScene({ assets, word, ...rest }: MomentCommon & { assets: TuneAssets; word: TuneWord }) {
  const build = useCallback((ctx: SceneContext, io: ShellIO) => buildTuneScene(ctx, io, { assets, word }), [assets, word])
  return <MomentShell name={`tune-${word}`} build={build} first="tune" {...rest} />
}
export function WearWordScene({ assets, word, ...rest }: MomentCommon & { assets: WearAssets; word: WearWord }) {
  const build = useCallback((ctx: SceneContext, io: ShellIO) => buildWearScene(ctx, io, { assets, word }), [assets, word])
  return <MomentShell name={`wear-${word}`} build={build} first="wear" {...rest} />
}
