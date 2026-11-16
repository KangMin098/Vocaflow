// apps/web/src/app/admin/curation/story-operations.ts
import type { StorySlotRow } from '@/lib/library/story/types'

export interface StorySeries {
  series_key: string
  title: string
  entries: Array<{ release_key: string; position: number }>
}

export function productionState(slot: StorySlotRow): string {
  if (slot.live_release_key) return '발행'
  if (!slot.latest_version_id) return '자리만 있음'
  if (slot.withdrawn_release_count > 0) return '철회 이력 · 본문 제출'
  if (slot.qualifying_review_count > 0) return '검수 있음 · 현재 판 확인'
  if (slot.review_count > 0) return '검수 중 · 현재 판 확인'
  return '본문 제출 · 독립 검수 대기'
}

export function productionSummary(slots: StorySlotRow[]) {
  return {
    slots: slots.length,
    submitted: slots.filter(s => s.latest_version_id !== null).length,
    live: slots.filter(s => s.live_release_key !== null).length,
    works: new Set(slots.map(s => s.work_key)).size,
  }
}

export const READER_CHECK_LABELS: Record<string, string> = {
  reader_experience: '독자 관점 종합(외부 검수 원본)',
  reader_stopping_points: '멈추고 싶은 지점',
  next_unit_interest: '다음 회차를 읽을 이유',
  character_voice: '인물의 말투와 생동감',
  clue_preservation: '쉬운 판의 단서 보존',
}

export function record(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {}
}

export function validSeries(data: unknown): data is StorySeries[] {
  return Array.isArray(data) && data.every(row => {
    const s = record(row)
    return typeof s.series_key === 'string' && typeof s.title === 'string' && Array.isArray(s.entries)
      && s.entries.every(entry => {
        const e = record(entry)
        return typeof e.release_key === 'string' && /^lsr_[0-9a-f]{32}$/.test(e.release_key)
          && typeof e.position === 'number' && Number.isSafeInteger(e.position) && e.position >= 0
      })
  })
}
