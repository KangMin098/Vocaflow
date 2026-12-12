// apps/web/src/lib/learner/audience.ts
// 학습자 구간(audience_band) 순수 함수 — 시계를 읽지 않는다(모든 시각은 now 인자).
// 한국 학년도: KST 3월 1일 시작. 값 범위는 user_profiles CHECK 제약과 같다.

export type AudienceBand = 'preschool' | 'elementary' | 'middle' | 'high' | 'general'
export type SchoolGrade =
  | 'e1' | 'e2' | 'e3' | 'e4' | 'e5' | 'e6'
  | 'm1' | 'm2' | 'm3'
  | 'h1' | 'h2' | 'h3'
  | 'n_su'
/** 출생 연도만으로는 만 14세를 확정할 수 없는 해가 있어 3분류 */
export type Under14 = 'yes' | 'no' | 'maybe'

export const AUDIENCE_BANDS: readonly AudienceBand[] = ['preschool', 'elementary', 'middle', 'high', 'general']
const LADDER: readonly Exclude<SchoolGrade, 'n_su'>[] = [
  'e1', 'e2', 'e3', 'e4', 'e5', 'e6', 'm1', 'm2', 'm3', 'h1', 'h2', 'h3',
]
const KST_OFFSET_MS = 9 * 60 * 60 * 1000
const MIN_BIRTH_YEAR = 1920

function validBirthYear(b: number | null | undefined, schoolYear: number): b is number {
  return typeof b === 'number' && Number.isInteger(b) && b >= MIN_BIRTH_YEAR && b <= schoolYear + 1
}

/** KST 기준 학년도. 2026-03-01 00:00 KST → 2026, 2026-02-28 → 2025 */
export function schoolYearOf(now: Date): number {
  const k = new Date(now.getTime() + KST_OFFSET_MS)
  const y = k.getUTCFullYear()
  return k.getUTCMonth() >= 2 ? y : y - 1
}

export function bandOfGrade(grade: SchoolGrade): AudienceBand {
  if (grade === 'n_su') return 'high'
  if (grade.startsWith('e')) return 'elementary'
  if (grade.startsWith('m')) return 'middle'
  return 'high'
}

/** 출생 연도 → 이번 학년도 학년. 학년도 − 출생연도 = 7 이 초1. 7 미만 preschool, 고3 이후 null */
export function gradeOfBirthYear(birthYear: number, now: Date): SchoolGrade | 'preschool' | null {
  const y = schoolYearOf(now)
  if (!validBirthYear(birthYear, y)) return null
  const idx = y - birthYear - 7
  if (idx < 0) return 'preschool'
  return LADDER[idx] ?? null
}

/** 학년 우선(학습자가 고른 값), 없으면 출생 연도. 둘 다 없으면 null(미입장). 졸업 후는 general */
export function audienceBandOf(
  input: { schoolGrade?: SchoolGrade | null; birthYear?: number | null },
  now: Date,
): AudienceBand | null {
  if (input.schoolGrade) return bandOfGrade(input.schoolGrade)
  const y = schoolYearOf(now)
  if (!validBirthYear(input.birthYear, y)) return null
  const g = gradeOfBirthYear(input.birthYear, now)
  if (g === 'preschool') return 'preschool'
  if (g == null) return 'general'
  return bandOfGrade(g)
}

/** 만 14세 미만 여부. 출생 연도 우선(더 직접적인 값), 없으면 학년의 표준 출생 연도. 판단 불가면 null */
export function under14Of(
  input: { schoolGrade?: SchoolGrade | null; birthYear?: number | null },
  now: Date,
): Under14 | null {
  const y = schoolYearOf(now)
  let b: number | null = null
  if (validBirthYear(input.birthYear, y)) b = input.birthYear
  else if (input.schoolGrade && input.schoolGrade !== 'n_su') {
    b = y - 7 - LADDER.indexOf(input.schoolGrade)
  }
  if (b == null) return null
  const diff = y - b
  if (diff <= 13) return 'yes'
  if (diff === 14) return 'maybe'
  return 'no'
}

/** 3월 1일 진급 — 저장값은 그대로 두고 읽을 때 계산한다. h3 다음은 졸업, n_su 는 그대로 */
export function advanceGrade(
  stored: { schoolGrade: SchoolGrade; recordedAt: Date },
  now: Date,
): { grade: SchoolGrade; graduated: false } | { grade: null; graduated: true } {
  if (stored.schoolGrade === 'n_su') return { grade: 'n_su', graduated: false }
  const steps = Math.max(0, schoolYearOf(now) - schoolYearOf(stored.recordedAt))
  const next = LADDER[LADDER.indexOf(stored.schoolGrade) + steps]
  return next ? { grade: next, graduated: false } : { grade: null, graduated: true }
}
