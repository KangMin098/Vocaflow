// apps/web/src/lib/library/band-shelf-catalog.ts
// 학습자 서재(도서 · 글) 기본 목록에 구간 서가 규칙(`lib/learner/band-shelf.ts`, 지시함 ⑩-2)을 건다.
//   - 구간을 모르면(비로그인 · 미설정 · 조회 실패) 목록을 그대로 둔다 — 규칙은 구간이 있을 때만.
//   - 검색에서도 안 보일 자료(어린이 구간의 teen·adult · 미판정 등)는 아예 뺀다.
//   - 기본 목록에서만 빠지고 검색으로는 열리는 자료(고등·일반의 kids)는 `shelf_hidden` 표시를 달아 넘긴다.

import type { SupabaseClient } from '@supabase/supabase-js'

import { bandById } from '@/lib/curriculum/bands'
import { AUDIENCE_BANDS, type AudienceBand } from '@/lib/learner/audience'
import { isOnShelf, type AgeBand } from '@/lib/learner/band-shelf'

const AGE_BANDS: readonly AgeBand[] = ['kids', 'teen', 'all', 'adult']

export function asAgeBand(v: unknown): AgeBand | null {
  return typeof v === 'string' && (AGE_BANDS as readonly string[]).includes(v) ? (v as AgeBand) : null
}

export function asAudienceBand(v: unknown): AudienceBand | null {
  return typeof v === 'string' && (AUDIENCE_BANDS as readonly string[]).includes(v) ? (v as AudienceBand) : null
}

/** 로그인 학습자의 `user_profiles.audience_band` — 비로그인 · 미설정 · 실패는 null(규칙을 걸지 않는다). */
export async function readLearnerAudienceBand(client: SupabaseClient): Promise<AudienceBand | null> {
  try {
    const { data } = await client.auth.getUser()
    const id = data?.user?.id
    if (!id) return null
    const { data: profile, error } = await client.from('user_profiles').select('audience_band').eq('user_id', id).maybeSingle()
    if (error) return null
    return asAudienceBand((profile as { audience_band?: unknown } | null)?.audience_band)
  } catch {
    return null
  }
}

/**
 * 서재 목록에 구간 서가를 건다. 순서는 바꾸지 않는다(화면이 자기 정렬을 한다).
 * `ageOf` 로 자료의 `library_*.age_band` 를 읽는다.
 */
export function shelveForBand<T>(
  audience: AudienceBand | null,
  items: readonly T[],
  ageOf: (item: T) => unknown,
  levelOf?: (item: T) => unknown,
): Array<T & { shelf_hidden?: boolean }> {
  if (!audience) return items.slice() as Array<T & { shelf_hidden?: boolean }>
  const ceiling = levelOf ? childLevelCeiling(audience) : null
  const out: Array<T & { shelf_hidden?: boolean }> = []
  for (const item of items) {
    const age = asAgeBand(ageOf(item))
    if (!isOnShelf(audience, age, 'search')) continue
    const tooHard = ceiling !== null && levelOf !== undefined && isAboveCeiling(levelOf(item), ceiling)
    out.push(
      isOnShelf(audience, age, 'default') && !tooHard
        ? (item as T & { shelf_hidden?: boolean })
        : { ...item, shelf_hidden: true },
    )
  }
  return out
}

/**
 * 어린이 구간(미취학·초등)의 기본 서가 칸 상한 — 구간 범위의 위 끝(`bands.ts`).
 * 연령대가 all 이어도 V8 희곡 같은 자료는 미취학 서가에 맞지 않는다(6막 1차 결함 #3).
 * 다른 구간은 칸으로 거르지 않는다(null).
 */
export function childLevelCeiling(audience: AudienceBand): number | null {
  if (audience !== 'preschool' && audience !== 'elementary') return null
  return bandById(audience)?.max ?? null
}

/** 칸을 모르는 자료(null)는 어린이 기본 서가에 올리지 않는다 — 미판정 연령대와 같은 규칙. */
function isAboveCeiling(level: unknown, ceiling: number): boolean {
  const n = typeof level === 'string' ? Number(level) : level
  return !(typeof n === 'number' && Number.isFinite(n)) || n > ceiling
}
