// apps/web/src/components/kids/papercut/motion/animals/AnimalMoment.tsx
// AnimalWord: 이름을 듣고 나면 그 동물이 제 집에서 나와 저답게 한 가지를 한다(여덟 동물).
'use client'
import { useCallback } from 'react'
import { MomentShell, type MomentCommon, type ShellIO } from '../MomentShell'
import type { SceneContext } from '../PixiStage'
import { buildAnimalsScene, type AnimalName, type AnimalsAssets } from './animals-scene'

/** picture = 앱이 그 동물에 쓰는 그림(투명) */
export function AnimalWord({ assets, animal, picture, ...rest }: MomentCommon & { assets: AnimalsAssets; animal: AnimalName; picture: string }) {
  const build = useCallback((ctx: SceneContext, io: ShellIO) => buildAnimalsScene(ctx, io, { assets, animal, picture }), [assets, animal, picture])
  return <MomentShell name={`animal-${animal}`} build={build} first="meet" {...rest} />
}
