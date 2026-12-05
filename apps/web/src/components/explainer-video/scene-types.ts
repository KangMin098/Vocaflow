// apps/web/src/components/explainer-video/scene-types.ts
// 장면 부품의 공통 props — 편마다 부품 하나가 `sceneId` 로 장면을 가른다.

import type { ComponentType } from 'react'

import type { ExplainerInput, Storyboard } from '@/lib/explainer-video/types'

export interface SceneProps {
  sceneId: string
  /** 장면 안 진행도 0~1 — 동작 줄이기·포스터에서는 1 */
  p: number
  input: ExplainerInput
  reduced: boolean
}

export interface ExplainerEntry {
  storyboard: Storyboard
  Scene: ComponentType<SceneProps>
}
