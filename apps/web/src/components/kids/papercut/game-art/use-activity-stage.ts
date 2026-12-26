// apps/web/src/components/kids/papercut/game-art/use-activity-stage.ts
'use client'
import { useState } from 'react'
import { usePaperIslandId } from '../screen-context'
import { gameAsset, useLayer } from './context'
import type { ArtSceneName } from './scenes'

const BASE: Partial<Record<ArtSceneName, string>> = { choose: 'stage-stump-island1', book: 'stage-book-island1', speak: 'stage-cave-island1', write: 'stage-desk-island1' }
export function activityStageKey(scene: ArtSceneName | null, islandId: string | null, has: (key: string) => boolean = key => !!gameAsset(key)): string {
  const variant = islandId === 'letter-island' ? 'stage-stump-island2' : islandId === 'phonics-island' ? 'stage-stump-island3' : null
  if (scene === 'choose' && variant && has(variant)) return variant
  return scene ? BASE[scene] ?? '' : ''
}

/** Share the same theme and image-error fallback between invitation and activity. */
export function useActivityStage(scene: ArtSceneName | null) {
  const islandId = usePaperIslandId()
  const [failedIsland, setFailedIsland] = useState<string | null>(null)
  const key = activityStageKey(scene, failedIsland === islandId ? null : islandId)
  return { stage: useLayer(key), onStageError: () => { if (key === 'stage-stump-island2' || key === 'stage-stump-island3') setFailedIsland(islandId) } }
}
