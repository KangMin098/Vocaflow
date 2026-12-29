// apps/web/src/components/kids/papercut/game-art/use-activity-stage.ts
'use client'
import { useState } from 'react'
import { usePaperIslandId } from '../screen-context'
import { gameAsset, useLayer } from './context'
import type { ArtSceneName } from './scenes'

const BASE: Partial<Record<ArtSceneName, string>> = { choose: 'stage-stump-island1', book: 'stage-book-island1', speak: 'stage-cave-island1', write: 'stage-desk-island1' }
export function activityStageKey(scene: ArtSceneName | null, islandId: string | null, has: (key: string) => boolean = key => !!gameAsset(key)): string {
  const island = islandId === 'letter-island' ? 2 : islandId === 'phonics-island' ? 3 : null
  const stem = scene === 'choose' ? 'stump' : scene === 'write' ? 'desk' : scene === 'speak' ? 'cave' : null
  const variant = island && stem ? `stage-${stem}-island${island}` : null
  if (variant && has(variant)) return variant
  return scene ? BASE[scene] ?? '' : ''
}

/** Share the same theme and image-error fallback between invitation and activity. */
export function useActivityStage(scene: ArtSceneName | null) {
  const islandId = usePaperIslandId()
  const [failedVariant, setFailedVariant] = useState<string | null>(null)
  const variant = activityStageKey(scene, islandId)
  const key = failedVariant === variant ? activityStageKey(scene, null) : variant
  return { stage: useLayer(key), onStageError: () => { if (scene && key !== BASE[scene]) setFailedVariant(key) } }
}
