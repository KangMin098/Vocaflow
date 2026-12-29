// apps/web/src/components/kids/papercut/motion/state/StateMoment.tsx
// FeelWordScene(happy · sad) · SizeWordScene(big · small)
'use client'
import { useCallback } from 'react'
import { MomentShell, type MomentCommon, type ShellIO } from '../MomentShell'
import type { SceneContext } from '../PixiStage'
import { buildFeelScene, type FeelAssets } from './feel-scene'
import type { FeelWord, SizeWord } from './parts'
import { buildSizeScene, type SizeAssets } from './size-scene'

export function FeelWordScene({ assets, word, ...rest }: MomentCommon & { assets: FeelAssets; word: FeelWord }) {
  const build = useCallback((ctx: SceneContext, io: ShellIO) => buildFeelScene(ctx, io, { assets, word }), [assets, word])
  return <MomentShell name={`feel-${word}`} build={build} first={word} {...rest} />
}
export function SizeWordScene({ assets, word, ...rest }: MomentCommon & { assets: SizeAssets; word: SizeWord }) {
  const build = useCallback((ctx: SceneContext, io: ShellIO) => buildSizeScene(ctx, io, { assets, word }), [assets, word])
  return <MomentShell name={`size-${word}`} build={build} first="size" {...rest} />
}
