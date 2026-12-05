// apps/web/src/lib/explainer-video/storyboards/index.ts
// 스토리보드 목록 — ③~⑦(구간 편)은 각 담당이 `<slug>.ts` 를 만들고 여기에 한 줄 더한다.

import type { ExplainerKey, Storyboard } from '../types'

import { LADDER_STORYBOARD } from './ladder'
import { READABLE_STORYBOARD } from './readable'

export const STORYBOARDS: Partial<Record<ExplainerKey, Storyboard>> = {
  ladder: LADDER_STORYBOARD,
  readable: READABLE_STORYBOARD,
  // preschool: PRESCHOOL_STORYBOARD,   ③
  // elementary: ELEMENTARY_STORYBOARD, ④
  // middle: MIDDLE_STORYBOARD,         ⑤
  // high: HIGH_STORYBOARD,             ⑥
  // adult: ADULT_STORYBOARD,           ⑦
}
