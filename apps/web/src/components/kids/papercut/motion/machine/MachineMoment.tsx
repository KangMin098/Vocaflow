// apps/web/src/components/kids/papercut/motion/machine/MachineMoment.tsx
// 기계 연출 — ItemMachine: 아이가 손잡이를 누르면 물건이 나온다 · CraneWord: up / down 의 뜻을 크레인이 보여 준다 · GearTransition: 활동 사이 톱니문.
// 무엇을 왜 받는지(금화·보상)는 정하지 않는다. 이미 받은 것을 보여 줄 뿐이다.
'use client'
import type { PictureRef } from '../picture'
import { forwardRef, useCallback, useImperativeHandle, useRef, useState } from 'react'
import { guardedCover } from '../guard'
import { MomentShell, type MomentCommon, type ShellIO } from '../MomentShell'
import { PixiStage, type SceneContext } from '../PixiStage'
import { buildGearTransition, type GearTransitionHandle } from './gear-transition'
import { buildMachineScene, type CraneWord as Word, type MachineAssets } from './machine-scene'

/** item = 나올 물건의 그림(투명 배경). line = 그 이름의 검증된 녹음 */
export function ItemMachine({ assets, item, length = 'full', auto = false, ...rest }: MomentCommon & { assets: MachineAssets; item: string | PictureRef; length?: 'full' | 'short'; /** 누르기를 기다리지 않는다 */ auto?: boolean }) {
  const build = useCallback((ctx: SceneContext, io: ShellIO) => buildMachineScene(ctx, io, { name: 'item', assets, item }), [assets, item])
  return <MomentShell name="item" build={build} {...(auto ? { first: length === 'short' ? 'item-short' : 'item' } : { first: null, afterTap: length === 'short' ? 'item-short' : 'item', tapLabel: 'Push' })} {...rest} />
}
/** 맞힌 뒤 1.5초: 낱말을 듣고, 톱니가 돌고, 상자가 그대로 한다 */
export function CraneWord({ assets, word, ...rest }: MomentCommon & { assets: MachineAssets; word: Word }) {
  const build = useCallback((ctx: SceneContext, io: ShellIO) => buildMachineScene(ctx, io, { name: 'crane', assets, word }), [assets, word])
  return <MomentShell name="crane" build={build} first={`crane-${word}`} {...rest} />
}

export type GearTransitionRef = { run: (onCovered: () => void | Promise<void>) => Promise<void>; used: () => string[] }
/** 장면 위에 늘 얹어 두는 톱니문. 쉬는 동안은 그리지 않고 누름도 막지 않는다. */
export const GearTransition = forwardRef<GearTransitionRef, { atlas: string; reduced?: boolean; onReady?: () => void }>(function GearTransition({ atlas, reduced = false, onReady }, ref) {
  const scene = useRef<GearTransitionHandle | null>(null), busy = useRef(false)
  const [on, setOn] = useState(false)
  const build = useCallback(async (ctx: SceneContext) => (scene.current = await buildGearTransition(ctx, atlas)), [atlas])
  useImperativeHandle(ref, () => ({
    used: () => scene.current?.used() ?? [],
    async run(onCovered) {
      const s = scene.current
      if (!s || busy.current) { await onCovered(); return }
      busy.current = true; setOn(true)
      try { await guardedCover(f => s.run(f), onCovered) } finally { busy.current = false; setOn(false) }
    },
  }), [])
  return <div aria-hidden="true" data-gears="" style={{ position: 'absolute', inset: 0, zIndex: 41, visibility: on ? 'visible' : 'hidden', pointerEvents: on ? 'auto' : 'none' }}><PixiStage name="gear-transition" build={build} reduced={reduced} paused={!on} onReady={onReady} /></div>
})
