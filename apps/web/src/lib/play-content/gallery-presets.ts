// apps/web/src/lib/play-content/gallery-presets.ts
// 관리자 「Play 화면 갤러리」용 성장 단계 예시 — 실제 학습 기록이 아니라 화면 검토용 고정 값이다.
// DB·학습 기록에 쓰지 않는다. 기기 저장(localStorage)은 예시마다 따로 쓰도록 galleryChildId 로 이름을 나눈다.

import { COMPANIONS, COMPANION_STAGE_AT, PARTNER_STAGE_AT, WORD_COMPANION_STAGE_AT, companionState, type CompanionState } from './companions'
import type { PlayGrowth } from './growth'
import { MUSEUM_HALLS } from './museum'
import { TOPIC_OF } from './museum-specimen'

export type GalleryPresetId = 'new' | 'week' | 'month' | 'season' | 'max'

export interface GalleryPreset {
  id: GalleryPresetId
  label: string
  /** 기능별 누적 놀이 수(듣기·말하기·읽기·쓰기 같은 값) */
  plays: number
  /** 기억한 낱말 수(learned) */
  words: number
  /** 논 날 수 */
  days: number
  /** 레벨 순서(드래곤·레벨 문턱용) */
  levelOrder: number
}

// 문턱(COMPANION_STAGE_AT 1·10·30·60·100 · PARTNER 1·20·60·120·200 · 낱말 1·30·60·100·150)을 단계마다 넘기도록 잡는다.
export const GALLERY_PRESETS: readonly GalleryPreset[] = [
  { id: 'new', label: '처음 (기록 0)', plays: 0, words: 0, days: 0, levelOrder: 1 },
  { id: 'week', label: '1주 (단계 2)', plays: 10, words: 12, days: 6, levelOrder: 2 },
  { id: 'month', label: '1달 (단계 3)', plays: 30, words: 60, days: 24, levelOrder: 5 },
  { id: 'season', label: '3달 (단계 4)', plays: 60, words: 110, days: 70, levelOrder: 12 },
  { id: 'max', label: '최대 (단계 5)', plays: 120, words: 200, days: 150, levelOrder: 30 },
]

/** 낱말 예시 풀: 박물관 주제관 낱말 + 표본 주제 낱말(중복 제거, 등장 순서 유지) */
export const GALLERY_WORD_POOL: readonly string[] = [...new Set([...MUSEUM_HALLS.flatMap(hall => hall.words), ...TOPIC_OF.keys()])]

export function galleryPreset(id: GalleryPresetId): GalleryPreset {
  return GALLERY_PRESETS.find(preset => preset.id === id) ?? GALLERY_PRESETS[0]
}

/** 예시마다 기기 저장 이름을 나눈다 — 실제 아이 프로필 id 와 겹치지 않는 접두사 */
export const galleryChildId = (id: GalleryPresetId): string => `gallery-preview-${id}`

export function galleryGrowth(preset: GalleryPreset): PlayGrowth {
  const skill = { total: preset.plays, today: preset.plays > 0 ? 3 : 0, week: Math.min(preset.plays, 12) }
  const words = GALLERY_WORD_POOL.slice(0, preset.words)
  return {
    skills: { listen: { ...skill }, speak: { ...skill }, read: { ...skill }, write: { ...skill } },
    words: { known: words.length, learned: words.length, fading: 0, met: words.length + (preset.words > 0 ? 5 : 0), next: words.length + 10, previous: Math.max(0, words.length - 10) },
    listening: { week: preset.plays >= 5 ? 0.8 : null, lastWeek: preset.plays >= 10 ? 0.7 : null },
    reading: { week: preset.plays >= 5 ? 0.75 : null, lastWeek: preset.plays >= 10 ? 0.65 : null },
    daysThisWeek: Math.min(preset.days, 5),
    playDays: preset.days,
    knownWords: words,
    learnedWords: words,
  }
}

/** 원화가 있는 동료 전부의 이 예시 상태 */
export function galleryCompanions(preset: GalleryPreset): CompanionState[] {
  const growth = galleryGrowth(preset)
  return COMPANIONS.filter(companion => companion.hasArt).map(companion => companionState(companion, growth, preset.levelOrder))
}

/** 문턱 상수 — 테스트에서 예시가 단계를 실제로 넘는지 확인할 때 쓴다 */
export const GALLERY_THRESHOLDS = { skill: COMPANION_STAGE_AT, partner: PARTNER_STAGE_AT, words: WORD_COMPANION_STAGE_AT } as const
