// apps/web/src/lib/learner/v-level-diagnosed.ts
// 진단 여부의 단일 출처 — DB `user_v_level_is_diagnosed` 와 같은 규칙:
//   진단됨 = v_level_diagnosed_at IS NOT NULL OR current_v_level > 0
// V0 은 「미진단」 센티널이 아니라 진단 결과로 나올 수 있는 가장 낮은 칸이다.

export interface VLevelProfileFields {
  current_v_level?: number | null
  v_level_diagnosed_at?: string | null
}

/** 프로필 조회에 함께 고를 컬럼 — `.select(V_LEVEL_PROFILE_COLUMNS)` */
export const V_LEVEL_PROFILE_COLUMNS = 'current_v_level, v_level_diagnosed_at'

export function isVLevelDiagnosed(p: VLevelProfileFields | null | undefined): boolean {
  if (!p) return false
  if (p.v_level_diagnosed_at) return true
  return typeof p.current_v_level === 'number' && p.current_v_level > 0
}

/** 진단된 학습자의 V레벨(0 포함). 미진단·프로필 없음은 null. */
export function effectiveVLevel(p: VLevelProfileFields | null | undefined): number | null {
  if (!isVLevelDiagnosed(p)) return null
  const v = p?.current_v_level
  return typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : 0
}

/**
 * 숫자 레벨 + (선택) 진단 여부 → 판정에 쓸 레벨. null = 미진단.
 * `diagnosed` 를 모르는 옛 호출부(숫자 0 = 미진단)는 undefined 로 두면 예전 규칙(> 0)을 따른다.
 */
export function resolveLevel(level: number | null | undefined, diagnosed?: boolean): number | null {
  if (level == null || !Number.isFinite(level) || level < 0) return diagnosed === true && level === 0 ? 0 : null
  if (diagnosed === false) return null
  if (diagnosed === true) return level
  return level > 0 ? level : null
}
