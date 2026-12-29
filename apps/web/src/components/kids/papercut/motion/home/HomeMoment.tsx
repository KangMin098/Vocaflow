// apps/web/src/components/kids/papercut/motion/home/HomeMoment.tsx
// FoodWordScene(egg · milk · water · rice) · HomeWordScene(bed · tree) · NumberWordScene(six ~ ten)
'use client'
import { useCallback } from 'react'
import { MomentShell, type MomentCommon, type ShellIO } from '../MomentShell'
import type { SceneContext } from '../PixiStage'
import { buildFoodScene, type FoodAssets } from './food-scene'
import { buildHomeScene, type HomeAssets } from './home-scene'
import { buildCountScene } from './count-scene'
import { EGG_COUNTS, HOME_PLAY, type FoodWord, type HomeWord, type NumberWord } from './parts'

export function FoodWordScene({ assets, word, ...rest }: MomentCommon & { assets: FoodAssets; word: FoodWord }) {
  const build = useCallback((ctx: SceneContext, io: ShellIO) => buildFoodScene(ctx, io, { assets, word }), [assets, word])
  return <MomentShell name={`food-${word}`} build={build} first={HOME_PLAY[word]} {...rest} />
}
export function HomeWordScene({ assets, word, ...rest }: MomentCommon & { assets: HomeAssets; word: HomeWord }) {
  const build = useCallback((ctx: SceneContext, io: ShellIO) => buildHomeScene(ctx, io, { assets, word }), [assets, word])
  return <MomentShell name={`home-${word}`} build={build} first={HOME_PLAY[word]} {...rest} />
}
export function NumberWordScene({ assets, word, ...rest }: MomentCommon & { assets: FoodAssets; word: NumberWord }) {
  const build = useCallback((ctx: SceneContext, io: ShellIO) => buildCountScene(ctx, io, { assets, word }), [assets, word])
  return <MomentShell name={`number-${word}`} build={build} first={`eggs-${EGG_COUNTS[word]}`} {...rest} />
}
