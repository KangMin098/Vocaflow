// apps/web/src/components/kids/papercut/PaperActivityStage.tsx
'use client'
import { useRef } from 'react'
import { usePaperScreen } from './screen-context'
import { ArtScene } from './game-art/context'
import { useRegisterActiveScene } from './game-art/active-scene'
import { useActivityStage } from './game-art/use-activity-stage'
import { useHoldScene } from './game-art/hold'
import './paper-activity-stage.css'

/** Decorative layer only; trace and repeat retain their original controllers. */
export function PaperActivityStage({ scene }: { scene: 'write' | 'speak' }) {
  const paper = usePaperScreen() === 'activity'
  useRegisterActiveScene(paper ? scene : null)
  return paper ? <ArtScene name={scene}><Layer scene={scene} /></ArtScene> : null
}

function Layer({ scene }: { scene: 'write' | 'speak' }) {
  const { stage, onStageError } = useActivityStage(scene)
  const root = useRef<HTMLElement | null>(null)
  useHoldScene(root)
  return stage ? <img ref={image => { root.current = image?.parentElement ?? null }} className="pc-activity-stage" src={stage.src} width={stage.w} height={stage.h} data-game-layer={stage.key} alt="" aria-hidden="true" draggable={false} onError={onStageError} /> : null
}
