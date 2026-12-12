// apps/web/src/lib/dict/card-fields.ts
// 구간별 낱말 카드 필드 규칙(순수 함수). 어떤 필드를 보이는지만 정한다 — 값이 없으면 그 필드는 빠진다.
import type { AudienceBand } from '@/lib/learner/audience'

export type CardField =
  | 'image' | 'audio' | 'meaning_primary' | 'meanings_all'
  | 'example' | 'exam_frequency' | 'collocations' | 'usage_notes'

export const CARD_FIELDS_BY_BAND: Readonly<Record<AudienceBand, readonly CardField[]>> = {
  preschool: ['image', 'audio', 'meaning_primary'],
  elementary: ['image', 'audio', 'meaning_primary'],
  middle: ['audio', 'meanings_all', 'example', 'exam_frequency'],
  high: ['audio', 'meanings_all', 'example', 'exam_frequency'],
  general: ['audio', 'meanings_all', 'example', 'collocations', 'usage_notes'],
}

/** 구간이 없으면(미입장) general 규칙 */
export function cardFieldsFor(band: AudienceBand | null | undefined): readonly CardField[] {
  return CARD_FIELDS_BY_BAND[band ?? 'general']
}

export type CardSource = Partial<Record<CardField, unknown>>

/** 규칙 중 실제 값이 있는 필드만, 규칙 순서대로 */
export function visibleCardFields(band: AudienceBand | null | undefined, src: CardSource): CardField[] {
  return cardFieldsFor(band).filter((f) => {
    const v = src[f]
    if (v == null) return false
    if (typeof v === 'string') return v.trim().length > 0
    if (Array.isArray(v)) return v.length > 0
    if (typeof v === 'number') return v > 0
    return true
  })
}
