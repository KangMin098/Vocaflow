// apps/web/src/components/kids/papercut/motion/life/LifeMoment.tsx
// DoWordScene(run · sit · eat) · FamilyWordScene(mom · dad · baby · brother · sister · family)
'use client'
import { useCallback } from 'react'
import { MomentShell, type MomentCommon, type ShellIO } from '../MomentShell'
import type { SceneContext } from '../PixiStage'
import { buildDoScene, type DoAssets } from './do-scene'
import { buildFamilyScene, type FamilyAssets } from './family-scene'
import type { DoWord, FamilyWord } from './parts'

export function DoWordScene({ assets, word, ...rest }: MomentCommon & { assets: DoAssets; word: DoWord }) {
  const build = useCallback((ctx: SceneContext, io: ShellIO) => buildDoScene(ctx, io, { assets, word }), [assets, word])
  return <MomentShell name={`do-${word}`} build={build} first={word} {...rest} />
}
export function FamilyWordScene({ assets, word, ...rest }: MomentCommon & { assets: FamilyAssets; word: FamilyWord }) {
  const build = useCallback((ctx: SceneContext, io: ShellIO) => buildFamilyScene(ctx, io, { assets, word }), [assets, word])
  return <MomentShell name={`family-${word}`} build={build} first={word === 'family' ? 'family' : 'member'} {...rest} />
}
