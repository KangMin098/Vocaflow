// apps/web/src/app/kids/_data/day-plan-server.ts
// 하루 계획 재료(PLAY_METHOD_ALIGNMENT_DESIGN §3.1·§3.2) — 지금 구간과 보호자가 넣은 학년. 읽기만 한다.
import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import { stageOf, type PlayStage } from '@/lib/play-content/stages'
import { stairOfCourse } from './receipt-response'

type IslandLike = { levels: readonly { unitIds: readonly string[] }[] }

/** 지금 유닛이 든 섬 → 구간. 유닛·섬 목록을 모르면 null(지어내지 않는다). */
export function currentStage(unitId: string | null | undefined, islands: readonly IslandLike[] | undefined): PlayStage | null {
  if (!unitId) return null
  return stageOf(stairOfCourse({ unitId }, islands) ?? null)
}

/** 보호자가 넣은 학년(0 = 미취학). 없거나 읽지 못하면 null — 시간 계산은 학년 없이도 돈다. */
export async function loadSchoolGrade(db: SupabaseClient, guardianId: string, childId: string): Promise<number | null> {
  try {
    const { data, error } = await db.from('kids_child_profiles').select('school_grade').eq('id', childId).eq('guardian_id', guardianId).maybeSingle()
    if (error || !data) return null
    const grade = (data as { school_grade: unknown }).school_grade
    return typeof grade === 'number' && Number.isInteger(grade) && grade >= 0 && grade <= 12 ? grade : null
  } catch {
    return null
  }
}

/** 보호자가 하루 시간을 고른 직후 「직접 고름」 표시(RPC). 함수가 없는 옛 DB·실패는 조용히 넘긴다 — 저장된 예산은 그대로 쓰인다. */
export async function markDailyLimitChosen(db: SupabaseClient, childId: string): Promise<boolean> {
  try {
    const { error } = await db.rpc('play_mark_daily_limit_chosen', { p_child: childId })
    return !error
  } catch {
    return false
  }
}
