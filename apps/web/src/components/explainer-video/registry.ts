// apps/web/src/components/explainer-video/registry.ts
// 편 열쇠 → (스토리보드 · 장면 부품). ③~⑦ 담당은 스토리보드 하나 + 장면 부품 하나를 만들고 여기에 한 줄을 더한다.
// 등록이 없는 열쇠는 재생기가 아무것도 그리지 않는다(/for/* 의 자리는 이미 배선돼 있다).

import { STORYBOARDS } from '@/lib/explainer-video/storyboards'
import type { ExplainerKey } from '@/lib/explainer-video/types'

import { AdultScene } from './AdultScenes'
import { ElementaryScene } from './ElementaryScenes'
import { HighScene } from './HighScenes'
import { LadderScene } from './LadderScenes'
import { MiddleScene } from './MiddleScenes'
import { PreschoolScene } from './PreschoolScenes'
import { ReadableScene } from './ReadableScenes'
import type { ExplainerEntry } from './scene-types'

const SCENES: Partial<Record<ExplainerKey, ExplainerEntry['Scene']>> = {
  ladder: LadderScene,
  readable: ReadableScene,
  preschool: PreschoolScene,
  elementary: ElementaryScene,
  middle: MiddleScene,
  high: HighScene,
  adult: AdultScene,
}

export function explainerEntry(key: ExplainerKey): ExplainerEntry | null {
  const storyboard = STORYBOARDS[key]
  const Scene = SCENES[key]
  return storyboard && Scene ? { storyboard, Scene } : null
}
