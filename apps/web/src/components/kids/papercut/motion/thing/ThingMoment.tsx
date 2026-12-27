// apps/web/src/components/kids/papercut/motion/thing/ThingMoment.tsx
// RideWordScene(탈것) · SnackWordScene(먹을 것) · BeastWordScene(동물) · DoorWordScene(door) · TuneWordScene(소리 나는 것) · WearWordScene(입고 쓰는 것)
'use client'
import { useCallback } from 'react'
import { MomentShell, type MomentCommon, type ShellIO } from '../MomentShell'
import type { SceneContext } from '../PixiStage'
import { buildMealScene, type MealAssets } from './meal-scene'
import type { PictureRef } from '../picture'
import type { MealWord, BeastSpec, BeastWord, PuppetSpec, RideSpec, RideWord, SnackWord, TuneWord, WearSpec, WearWord } from './parts'
import { buildPlaceScene, type PlaceAssets } from './place-scene'
import { buildPuppetScene } from './puppet-scene'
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

/** 앱 그림을 끼우는 틀. 무엇을 끼울지는 등록표(motion/registry.json)가 정한다 */
export type SlotScene =
  | { template: 'ride'; assets: RideAssets; spec: RideSpec }
  | { template: 'beast'; assets: BeastAssets; spec: BeastSpec }
  | { template: 'wear'; assets: WearAssets; spec: WearSpec }
  | { template: 'snack'; assets: SnackAssets }
  | { template: 'place'; assets: PlaceAssets }
  | { template: 'puppet'; assets: PlaceAssets; spec: PuppetSpec }
export function SlotWordScene({ slot, word, picture, ...rest }: MomentCommon & { slot: SlotScene; word: string; picture: PictureRef }) {
  const build = useCallback((ctx: SceneContext, io: ShellIO) => {
    switch (slot.template) {
      case 'ride': return buildRideScene(ctx, io, { assets: slot.assets, word, picture, spec: slot.spec })
      case 'beast': return buildBeastScene(ctx, io, { assets: slot.assets, word, picture, spec: slot.spec })
      case 'wear': return buildWearScene(ctx, io, { assets: slot.assets, word, picture, spec: slot.spec })
      case 'snack': return buildSnackScene(ctx, io, { assets: slot.assets, word, picture })
      case 'puppet': return buildPuppetScene(ctx, io, { assets: slot.assets, word, picture, spec: slot.spec })
      case 'place': return buildPlaceScene(ctx, io, { assets: slot.assets, word, picture })
    }
  }, [slot, word, picture])
  return <MomentShell name={`${slot.template}-${word}`} build={build} first={slot.template} {...rest} />
}
