// apps/web/src/components/kids/papercut/motion/thing/ThingMoment.tsx
// RideWordScene(탈것) · SnackWordScene(먹을 것) · BeastWordScene(동물) · DoorWordScene(door)
'use client'
import { useCallback } from 'react'
import { MomentShell, type MomentCommon, type ShellIO } from '../MomentShell'
import type { SceneContext } from '../PixiStage'
import type { BeastWord, RideWord, SnackWord } from './parts'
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
