// apps/web/src/lib/explainer-video/storyboards/index.ts
// 스토리보드 목록 — ③~⑦(구간 편)은 각 담당이 `<slug>.ts` 를 만들고 여기에 한 줄 더한다.

import type { ExplainerKey, Storyboard } from '../types'

import { ADULT_STORYBOARD } from './adult'
import { ELEMENTARY_STORYBOARD } from './elementary'
import { HIGH_STORYBOARD } from './high'
import { LADDER_STORYBOARD } from './ladder'
import { MIDDLE_STORYBOARD } from './middle'
import { PRESCHOOL_STORYBOARD } from './preschool'
import { READABLE_STORYBOARD } from './readable'

export const STORYBOARDS: Partial<Record<ExplainerKey, Storyboard>> = {
  ladder: LADDER_STORYBOARD,
  readable: READABLE_STORYBOARD,
  preschool: PRESCHOOL_STORYBOARD,
  elementary: ELEMENTARY_STORYBOARD,
  middle: MIDDLE_STORYBOARD,
  high: HIGH_STORYBOARD,
  adult: ADULT_STORYBOARD,
}
