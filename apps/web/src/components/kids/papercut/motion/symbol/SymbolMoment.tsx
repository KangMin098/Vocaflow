// apps/web/src/components/kids/papercut/motion/symbol/SymbolMoment.tsx
// SymbolGrow: 유닛을 마치면 섬의 상징물에 조각 하나가 붙는다. 레벨의 여섯째면 지어진 데까지가 살아 움직인다(섬 1~6).
'use client'
import { useCallback } from 'react'
import { sfxStep } from '@/lib/play-content/sfx'
import { MomentShell, type MomentCommon, type ShellIO } from '../MomentShell'
import type { SceneContext } from '../PixiStage'
import type { SymbolIsland } from './plan'
import { buildSymbolScene, type SymbolAssets } from './symbol-scene'

/** n = 이번 유닛까지 붙은 조각 수(pieceNumber). picture = 그 유닛의 낱말 그림(투명) */
export function SymbolGrow({ assets, island, n, picture, length = 'full', ...rest }: MomentCommon & { assets: SymbolAssets; island: SymbolIsland; n: number; picture?: string; length?: 'full' | 'short' }) {
  const build = useCallback((ctx: SceneContext, io: ShellIO) => buildSymbolScene(ctx, io, { assets, island, n, picture, note: i => sfxStep('paper-tick', i) }), [assets, island, n, picture])
  const name = n % 6 === 0 ? 'symbol-level' : 'symbol-unit'
  return <MomentShell name={name} build={build} first={length === 'short' ? `${name}-short` : name} captionTop={690} {...rest} />
}
