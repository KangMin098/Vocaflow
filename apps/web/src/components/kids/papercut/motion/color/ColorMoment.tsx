// apps/web/src/components/kids/papercut/motion/color/ColorMoment.tsx
// ColorWordScene: 이름을 듣고 나면 흰 물건 셋이 모두 그 색이 된다(여덟 색).
'use client'
import { useCallback } from 'react'
import { MomentShell, type MomentCommon, type ShellIO } from '../MomentShell'
import type { SceneContext } from '../PixiStage'
import { buildColorScene, type ColorAssets } from './color-scene'
import type { ColorWord } from './parts'

export function ColorWordScene({ assets, word, ...rest }: MomentCommon & { assets: ColorAssets; word: ColorWord }) {
  const build = useCallback((ctx: SceneContext, io: ShellIO) => buildColorScene(ctx, io, { assets, word }), [assets, word])
  return <MomentShell name={`color-${word}`} build={build} first="paint" {...rest} />
}
