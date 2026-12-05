// apps/web/src/lib/vcb/compose/band-presets.ts
// 구간별 단어장 구성안(구간 설계 ②-4) — 새 청사진을 만들지 않고 기존 청사진(blueprints.ts)에 구간 파라미터를 입힌 프리셋.
// 칸은 「배울 칸」(set_learn_v = 소속 낱말 칸의 가운데값) 기준으로 맞춘다 — v_level_min/max 가 그 범위를 정한다.
// themes 는 dictionary_categories L1 name_ko 다(실측 2026-12-05: V0~V1 낱말 동물 19 · 사람 149 · 집과 건물 54).
// 발행은 하지 않는다: 이 표는 어드민 조립실이 초안을 만들 때 고르는 출발점이다. 그림 사전(picture-dict)은
// image_url 이 비어 있어(asset_gap) 미취학 프리셋에 쓰지 않고, 그림 자산이 생기면 바꾼다.

import type { AudienceBand } from '@/lib/learner/audience'

import { getBlueprint, type BlueprintParams } from './blueprints'

export interface BandPreset {
  band: AudienceBand
  key: string
  blueprint: string
  /** 구간 화면에 보일 이름 */
  title: string
  params: BlueprintParams
  /** 기대하는 배울 칸 범위(포함) */
  learnV: { min: number; max: number }
}

export const BAND_PRESETS: readonly BandPreset[] = [
  {
    band: 'preschool',
    key: 'preschool-first-words',
    blueprint: 'topic-field',
    title: '첫 낱말 — 동물·사람·집',
    params: { slug: 'band-preschool-first-words', title: '첫 낱말 — 동물·사람·집', themes: ['동물', '사람', '집과 건물'], v_level_min: 0, v_level_max: 1, count: 20, cover_emoji: '🐣' },
    learnV: { min: 0, max: 1 },
  },
  {
    band: 'elementary',
    key: 'elementary-phonics',
    blueprint: 'rhyme-phonics',
    title: '소리 규칙 — 같은 끝소리',
    params: { slug: 'band-elementary-phonics', title: '소리 규칙 — 같은 끝소리', v_level_min: 1, v_level_max: 2, count: 60, cover_emoji: '🔤' },
    learnV: { min: 1, max: 2 },
  },
  {
    band: 'elementary',
    key: 'elementary-sight',
    blueprint: 'freq-tier',
    title: '자주 보는 낱말',
    params: { slug: 'band-elementary-sight', title: '자주 보는 낱말', v_level_min: 1, v_level_max: 3, count: 200, cover_emoji: '👀' },
    learnV: { min: 1, max: 3 },
  },
  {
    band: 'middle',
    key: 'middle-core',
    blueprint: 'level-band',
    title: '중등 핵심 V3~V5',
    params: { slug: 'band-middle-core', title: '중등 핵심 V3~V5', v_level_min: 3, v_level_max: 5, count: 400, cover_emoji: '📗' },
    learnV: { min: 3, max: 5 },
  },
  {
    band: 'high',
    key: 'high-exam-outside',
    blueprint: 'exam-items',
    title: '교육과정 밖 시험 어휘',
    params: { slug: 'band-high-exam-outside', title: '교육과정 밖 시험 어휘', v_level_min: 4, v_level_max: 8, frequency_tier_min: 2, count: 400, cover_emoji: '📝' },
    learnV: { min: 4, max: 8 },
  },
  {
    band: 'general',
    key: 'general-business',
    blueprint: 'domain-specialty',
    title: '업무 영어',
    params: { slug: 'band-general-business', title: '업무 영어', tags: ['bel_1.0'], cover_emoji: '💼' },
    learnV: { min: 4, max: 9 },
  },
]

export function presetsForBand(band: AudienceBand): BandPreset[] {
  return BAND_PRESETS.filter((p) => p.band === band)
}

/** 프리셋이 가리키는 청사진이 있고 조립 가능한(ready·partial) 것인지 */
export function presetIsBuildable(p: BandPreset): boolean {
  const b = getBlueprint(p.blueprint)
  return b !== null && (b.status === 'ready' || b.status === 'partial')
}
