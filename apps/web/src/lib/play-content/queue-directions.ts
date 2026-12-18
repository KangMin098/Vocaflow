// apps/web/src/lib/play-content/queue-directions.ts
import pilot from './narration-directions.json'
import stem from '../../../../../scripts/kids/voice/stem-ten-directions.json'
import type { NarrationDirection } from './narration'

/** 시범 목록에 편입된 책은 시범 연출표만 쓴다. */
const pilotIds = new Set(pilot.directions.map(d => d.book_id))
export const queueDirections = [
  ...pilot.directions,
  ...stem.directions.filter(d => !pilotIds.has(d.book_id)),
] as unknown as (NarrationDirection & { island?: number | null })[]
