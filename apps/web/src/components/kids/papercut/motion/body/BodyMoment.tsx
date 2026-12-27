// apps/web/src/components/kids/papercut/motion/body/BodyMoment.tsx
// BodyWordScene: 돋보기가 핍의 그 자리를 비추고, 핍이 그 자리로 할 수 있는 일을 한다(여덟 낱말).
'use client'
import { useCallback } from 'react'
import { MomentShell, type MomentCommon, type ShellIO } from '../MomentShell'
import type { SceneContext } from '../PixiStage'
import { buildBodyScene, type BodyAssets, type BodyWord } from './body-scene'

/** mouse = 앱의 쥐 그림(ear 에만 쓴다) */
export function BodyWordScene({ assets, word, mouse, ...rest }: MomentCommon & { assets: BodyAssets; word: BodyWord; mouse?: string }) {
  const build = useCallback((ctx: SceneContext, io: ShellIO) => buildBodyScene(ctx, io, { assets, word, mouse }), [assets, mouse, word])
  return <MomentShell name={`body-${word}`} build={build} first="show" {...rest} />
}
