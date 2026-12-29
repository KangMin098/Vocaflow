// apps/web/src/app/kids/_data/start-finder-server.ts
// 시작 섬 찾기 — 서버 읽기(보호자 RLS). 판정은 start-finder.ts 의 순수 함수.
// 건너뛴 섬 낱말의 다시 만나기 씨앗은 따로 저장하지 않는다 — 시작 정하기 기록(play_level_assignments · source='placement')과 꾸러미에서 매번 계산한다.
import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import { activityWords, type KidsWord } from '@/components/kids/contracts'
import { loadPlayCatalog } from './bundle-server'
import type { PlayCatalog } from './bundles'
import { islandOfLevel } from './unit-check'
import { placementSeedMetAt, skippedIslandWords } from './start-finder'
import { metReviewDue, type WordEvidence } from './word-memory'

/** 다시 만나기 씨앗(건너뛴 섬 낱말 → 낱말 · 만난 때). start-finder-server 가 시작 위치 기록과 꾸러미에서 계산한다. */
export type PlacementSeed = { words: Map<string, KidsWord>; metAt: Map<string, Date> }

/**
 * 건너뛴 섬 낱말 가운데 오늘 첫 다시 만나기로 올릴 것(아직 증거 없음 · 코스에서 만난 낱말이 아님 · 시작을 정한 날 뒤). 증거가 생기면 평소 간격 복습으로 넘어간다.
 */
export function seededReview(seed: PlacementSeed, evidence: readonly WordEvidence[], words: ReadonlyMap<string, KidsWord>, now: Date, room: number): KidsWord[] {
  if (room <= 0 || !seed.words.size) return []
  const met = new Set([...words.keys()].map(word => word.toLowerCase()))
  const pool = new Set([...seed.words.keys()].filter(word => !met.has(word)))
  return metReviewDue(seed.metAt, evidence, pool, now, room).map(word => seed.words.get(word)!)
}

export type AssignmentRow = { id: string; level_id: string; source: string; created_at: string }
const EMPTY: PlacementSeed = { words: new Map(), metAt: new Map() }

/** 이 아이의 시작 위치 기록(오래된 → 최근). 못 읽으면 던진다. */
export async function readAssignments(db: SupabaseClient, guardianId: string, childId: string): Promise<AssignmentRow[]> {
  const result = await db.from('play_level_assignments').select('id,level_id,source,created_at').eq('child_id', childId).eq('guardian_id', guardianId).order('created_at').order('id')
  if (result.error || !Array.isArray(result.data)) throw new Error('assignments unavailable')
  return result.data as AssignmentRow[]
}

/**
 * 건너뛴 섬 = 시작 정하기로 놓인 섬보다 낮은 섬. 보호자가 뒤에 더 낮춘 섬이 있으면 그 아래까지만(다시 걷게 된 섬은 코스에서 만난다).
 * 순수 계산 — 테스트가 직접 부른다.
 */
export function placementSeedFrom(rows: readonly AssignmentRow[], catalog: Pick<PlayCatalog, 'islands' | 'units' | 'courses'>): PlacementSeed {
  const placement = rows.find(row => row.source === 'placement')
  if (!placement) return EMPTY
  const placed = islandOfLevel(placement.level_id, catalog.islands) ?? 1
  const latest = islandOfLevel(rows.at(-1)!.level_id, catalog.islands) ?? 1
  const upTo = Math.min(placed, latest)
  if (upTo <= 1) return EMPTY
  const words = skippedIslandWords(catalog, upTo, activityWords)
  const at = new Date(placement.created_at)
  if (!Number.isFinite(at.getTime())) return EMPTY
  return { words: new Map(words.map(word => [word.word.toLowerCase(), word])), metAt: placementSeedMetAt(words, at) }
}

/** 다시 만나기 씨앗(건너뛴 섬 낱말). 읽지 못하면 비어 있다 — 다시 만나기는 나머지 기록으로 그대로 돈다. */
export async function loadPlacementSeed(db: SupabaseClient, guardianId: string, childId: string): Promise<PlacementSeed> {
  try {
    const rows = await readAssignments(db, guardianId, childId)
    if (!rows.some(row => row.source === 'placement')) return EMPTY
    return placementSeedFrom(rows, await loadPlayCatalog(childId))
  } catch { return EMPTY }
}
