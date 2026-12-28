// apps/web/src/components/kids/papercut/motion/day/TurnTransition.tsx
// 활동 사이의 이음을 띄우는 층(turn-scene). 쉬는 동안은 그리지 않고 누름도 막지 않는다. 그림이 못 서도 화면은 바뀐다.
'use client'
import { forwardRef, useCallback, useImperativeHandle, useRef, useState } from 'react'
import { guardedCover } from '../guard'
import { PixiStage, type SceneContext } from '../PixiStage'
import { buildTurnScene, type TurnHandle } from './turn-scene'

export type TurnRef = { run: (onCovered: () => void | Promise<void>) => Promise<void> }
export const TurnTransition = forwardRef<TurnRef, { reduced?: boolean; onReady?: () => void }>(function TurnTransition({ reduced = false, onReady }, ref) {
  const scene = useRef<TurnHandle | null>(null), busy = useRef(false), [on, setOn] = useState(false)
  const build = useCallback(async (ctx: SceneContext) => (scene.current = await buildTurnScene(ctx)), [])
  useImperativeHandle(ref, () => ({
    async run(onCovered) {
      const s = scene.current
      if (!s || busy.current) { await onCovered(); return }
      busy.current = true; setOn(true)
      try { await guardedCover(f => s.run(f), onCovered) } finally { busy.current = false; setOn(false) }
    },
  }), [])
  return <div aria-hidden="true" data-turn="" style={{ position: 'absolute', inset: 0, zIndex: 41, visibility: on ? 'visible' : 'hidden', pointerEvents: on ? 'auto' : 'none' }}><PixiStage name="day-turn" build={build} reduced={reduced} paused={!on} onReady={onReady} /></div>
})
