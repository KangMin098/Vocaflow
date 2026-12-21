// apps/web/src/app/kids/_data/unit-check-server.ts
// 유닛 들머리 확인 — 서버 읽기(보호자 RLS). 판정은 unit-check.ts 의 순수 함수.
// play_unit_checks 표가 없는 DB(42P01·PGRST205)에서는 기능을 끈다(지금처럼 코스가 바로 열린다).
import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { KidsUnitQuiz } from '@/components/kids/contracts'
import type { PlayCatalog } from './bundles'
import { kidsCurriculumContext } from './curriculum-server'
import type { CurriculumQuizReceipt, KidsCurriculumState } from './curriculum'
import { publicKidsQuiz, type AuthoredKidsQuiz } from './quiz-catalog'
import { islandOfLevel, islandOfUnit, knownUnitIds, pickUnitCheckQuestions, unitCheckDue, unitCheckEligible, unitCheckSchemaMissing, type UnitCheckRow } from './unit-check'
import { loadUnitPrecheck, type UnitPrecheckDue } from './unit-precheck-server'

export type UnitCheckContext = { db: SupabaseClient; guardianId: string; state: KidsCurriculumState; quizzes: readonly CurriculumQuizReceipt[]; catalog: PlayCatalog }
export type UnitCheckSnapshot = {
  enabled: boolean; rows: UnitCheckRow[]; knownUnitIds: string[]; due: { unitId: string; authored: AuthoredKidsQuiz; quiz: KidsUnitQuiz } | null
  /**
   * 계약 판 8 §24 unit_precheck 묶음의 들머리 확인(catalog.unitChecks 가 없는 유닛만) — 기능 플래그 PLAY_UNIT_PRECHECK 기본 꺼짐이라 지금은 늘 없다.
   * 화면에 아직 붙지 않았다: course-view 는 due 만 본다. 붙일 때 아이에게는 precheck.screen 만 보내고 precheck.unit(정답)은 서버 판정(gradePrecheck)에만 쓴다.
   */
  precheck?: UnitPrecheckDue | null
}

const OFF: UnitCheckSnapshot = { enabled: false, rows: [], knownUnitIds: [], due: null }

/** 이 아이의 들머리 확인 기록. 표가 없으면 null(기능 끔). 다른 오류는 던진다. */
export async function readUnitChecks(db: SupabaseClient, guardianId: string, childId: string): Promise<UnitCheckRow[] | null> {
  const result = await db.from('play_unit_checks').select('unit_id,answers,first_correct').eq('child_id', childId).eq('guardian_id', guardianId)
  if (result.error) { if (unitCheckSchemaMissing(result.error)) return null; throw new Error('unit checks unavailable') }
  return Array.isArray(result.data) ? result.data as UnitCheckRow[] : []
}

/**
 * 들머리 문항(정답 포함) — 들머리 전용 발행 문항(catalog.unitChecks)에서만 고른다. 없으면 null(기능 끔).
 * 그 유닛의 유닛 퀴즈 문항은 쓰지 않는다 — 미리 보면 유닛 퀴즈 첫 시도(첫 응답 판정·연속 만점)가 오염된다(독립 검토 ④).
 */
export function unitCheckQuiz(catalog: PlayCatalog, unitId: string): { authored: AuthoredKidsQuiz; quiz: KidsUnitQuiz } | null {
  const source = catalog.unitChecks?.find(quiz => quiz.unitId === unitId)
  const questions = pickUnitCheckQuestions(source?.questions)
  if (!source || !questions) return null
  const authored: AuthoredKidsQuiz = { id: `${source.id}-check`, unitId, revision: source.revision, questions }
  return { authored, quiz: publicKidsQuiz(authored) }
}

async function childSchoolGrade(db: SupabaseClient, guardianId: string, childId: string): Promise<number | null> {
  const result = await db.from('kids_child_profiles').select('school_grade').eq('id', childId).eq('guardian_id', guardianId).maybeSingle()
  if (result.error || !result.data) return null
  const grade = (result.data as { school_grade?: unknown }).school_grade
  return typeof grade === 'number' && Number.isInteger(grade) ? grade : null
}

async function placementIslands(db: SupabaseClient, guardianId: string, childId: string, catalog: PlayCatalog): Promise<number[]> {
  const result = await db.from('play_level_assignments').select('level_id').eq('child_id', childId).eq('guardian_id', guardianId).eq('source', 'placement')
  if (result.error || !Array.isArray(result.data)) return []
  return result.data.flatMap(row => { const island = islandOfLevel(String((row as { level_id?: unknown }).level_id ?? ''), catalog.islands); return island === undefined ? [] : [island] })
}

/**
 * 지금 띄울 들머리 확인(있으면)과 「아는 유닛」 목록. 읽기 실패는 기능을 끈다 — 코스 진행을 막지 않는다.
 * 섬 번호는 기존 카탈로그(stairOfCourse 와 같은 계산)로 정한다.
 */
export async function loadUnitCheck(childId: string, context: UnitCheckContext): Promise<UnitCheckSnapshot> {
  try {
    const rows = await readUnitChecks(context.db, context.guardianId, childId)
    if (rows === null) return OFF
    const snapshot: UnitCheckSnapshot = { enabled: true, rows, knownUnitIds: knownUnitIds(rows), due: null }
    const { state, catalog } = context
    const unitId = state.unitId
    if (!unitId || state.status !== 'course') return snapshot
    const island = islandOfUnit(unitId, catalog.islands)
    const questions = unitCheckQuiz(catalog, unitId)
    // 발행 문항(catalog.unitChecks)이 먼저. 없을 때만 들머리 묶음 어댑터(플래그 꺼짐이면 null — 지금처럼).
    const precheck = questions ? null : loadUnitPrecheck(unitId)
    const checked = new Set(rows.map(row => row.unit_id))
    // 자격 읽기는 문항·섬·때가 맞을 때만(쓸데없는 조회를 줄인다).
    if (!unitCheckDue({ state, island, eligible: true, checkedUnitIds: checked, hasQuestions: !!questions || !!precheck })) return snapshot
    const [schoolGrade, islands] = await Promise.all([childSchoolGrade(context.db, context.guardianId, childId), placementIslands(context.db, context.guardianId, childId, catalog)])
    const eligible = unitCheckEligible({ schoolGrade, placementIslands: islands, unitIds: catalog.units.map(unit => unit.id), unitId, quizzes: context.quizzes })
    if (!eligible) return snapshot
    if (!questions) return precheck ? { ...snapshot, precheck } : snapshot
    return { ...snapshot, due: { unitId, ...questions } }
  } catch {
    return OFF
  }
}

/**
 * 코스 화면 입구용: 유닛 첫날 시작 전(코스·첫날·활동 0)에만 진도 문맥을 읽어 판정한다. 그 밖의 때는 DB 를 읽지 않는다.
 * 문맥을 읽지 못하거나 진도가 그새 바뀌었으면 끈다.
 */
export async function loadUnitCheckFor(childId: string, state: KidsCurriculumState): Promise<UnitCheckSnapshot> {
  if (state.status !== 'course' || state.promotionLevelId || !state.unitId || state.dayInUnit !== 1 || state.activityIndex !== 0) return OFF
  try {
    const context = await kidsCurriculumContext(childId)
    if (context.state.status !== 'course' || context.state.unitId !== state.unitId || context.state.courseId !== state.courseId) return OFF
    return await loadUnitCheck(childId, context)
  } catch {
    return OFF
  }
}
