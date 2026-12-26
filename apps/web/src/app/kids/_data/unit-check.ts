// apps/web/src/app/kids/_data/unit-check.ts
// 유닛 들머리 확인(PLAY_METHOD_ALIGNMENT_DESIGN §3.5) — 순수 판정. DB·시계를 읽지 않는다.
// 섬 2~3 유닛을 시작하기 전 한 번, 다섯 문항 첫 응답. 다섯 모두 맞으면 「아는 유닛」으로 기록한다.
// 맞히지 못해도 아무 말 없이 그 유닛을 평소처럼 시작한다(결과를 아이에게 보이지 않는다).
// 계단 오르기·코스 진행·유닛 퀴즈 판정은 건드리지 않는다 — 기록만 더한다.
import { quizSkill } from '@/components/kids/contracts'
import { gradeKidsQuiz, type GradedQuizQuestion, type KidsCurriculumState, type QuizAnswer } from './curriculum'

/** 들머리 확인을 두는 섬 번호(1부터). */
export const UNIT_CHECK_ISLANDS: readonly number[] = [2, 3]
/** 7세 이상 시작의 대용 — kids_child_profiles.school_grade(0=취학 전, 1=초1 …). 나이 칸은 없다. */
export const UNIT_CHECK_MIN_GRADE = 1
/** 배치(시작 정하기) 결과가 이 섬 이상이면 뜬다. */
export const UNIT_CHECK_MIN_PLACEMENT_ISLAND = 2
/** 앞 유닛 퀴즈 첫 시도 만점이 이만큼 이어지면 뜬다. */
export const UNIT_CHECK_PERFECT_STREAK = 2
export const UNIT_CHECK_SIZE = 5

type IslandLike = { levels: readonly { unitIds: readonly string[] }[] }
/** 유닛 → 섬 번호(1부터). stairOfCourse 와 같은 계산(섬 목록에서 그 유닛을 품은 섬의 순서). 못 찾으면 undefined. */
export function islandOfUnit(unitId: string, islands: readonly IslandLike[] | undefined): number | undefined {
  const index = (islands ?? []).findIndex(island => island.levels.some(level => level.unitIds.includes(unitId)))
  return index < 0 ? undefined : index + 1
}
/** 레벨 id → 섬 번호(1부터). */
export function islandOfLevel(levelId: string, islands: readonly { levels: readonly { id: string }[] }[] | undefined): number | undefined {
  const index = (islands ?? []).findIndex(island => island.levels.some(level => level.id === levelId))
  return index < 0 ? undefined : index + 1
}

export type UnitQuizFirstAttempt = { unit_id: string; attempt_no: number; assisted: boolean; score: number }

/** 바로 앞 유닛들의 퀴즈 첫 시도(attempt_no=1, 도움 없음)가 UNIT_CHECK_PERFECT_STREAK 번 이어 만점인지. */
export function perfectQuizStreak(unitIds: readonly string[], unitId: string, quizzes: readonly UnitQuizFirstAttempt[]): boolean {
  const index = unitIds.indexOf(unitId)
  if (index < UNIT_CHECK_PERFECT_STREAK) return false
  return unitIds.slice(index - UNIT_CHECK_PERFECT_STREAK, index).every(id => quizzes.some(row => row.unit_id === id && row.attempt_no === 1 && row.assisted === false && row.score === UNIT_CHECK_SIZE))
}

export interface UnitCheckEligibility {
  /** kids_child_profiles.school_grade. 없거나 읽지 못하면 null. */
  schoolGrade: number | null
  /** 시작 정하기(source='placement')로 놓인 섬 번호들. */
  placementIslands: readonly number[]
  /** 카탈로그 순서의 유닛 id. */
  unitIds: readonly string[]
  unitId: string
  quizzes: readonly UnitQuizFirstAttempt[]
}

/** 들머리 확인이 뜨는 아이인가 — 셋 중 하나. 그 밖의 아이에게는 뜨지 않는다(모르는 문제가 첫 경험이 되지 않게). */
export function unitCheckEligible(input: UnitCheckEligibility): boolean {
  if (input.schoolGrade !== null && Number.isInteger(input.schoolGrade) && input.schoolGrade >= UNIT_CHECK_MIN_GRADE) return true
  if (input.placementIslands.some(island => island >= UNIT_CHECK_MIN_PLACEMENT_ISLAND)) return true
  return perfectQuizStreak(input.unitIds, input.unitId, input.quizzes)
}

/**
 * 그 유닛의 기존 퀴즈 문항에서 들머리 문항 다섯을 고른다(새 콘텐츠를 만들지 않는다).
 * 「읽고 고르거나 듣고 고른다」 — 고르는 문항(듣기·읽기)만. 다섯이 다 고르는 문항이 아니면 null(그 유닛은 끈다).
 */
export function pickUnitCheckQuestions<Q extends GradedQuizQuestion>(questions: readonly Q[] | undefined): Q[] | null {
  if (!questions || questions.length !== UNIT_CHECK_SIZE) return null
  const choose = questions.filter(question => { const skill = quizSkill(question); return (skill === 'listen' || skill === 'read') && question.choices.length >= 2 })
  return choose.length === UNIT_CHECK_SIZE ? choose : null
}

/** 지금 이 유닛의 들머리 확인을 띄울 때인가 — 유닛 첫날 코스를 아직 시작하지 않았고, 섬 2~3, 자격 있음, 이 유닛 기록 없음. */
export function unitCheckDue(input: { state: Pick<KidsCurriculumState, 'status' | 'unitId' | 'dayInUnit' | 'activityIndex' | 'promotionLevelId'>; island: number | undefined; eligible: boolean; checkedUnitIds: ReadonlySet<string>; hasQuestions: boolean }): boolean {
  const { state } = input
  return state.status === 'course' && !state.promotionLevelId && !!state.unitId && state.dayInUnit === 1 && state.activityIndex === 0
    && input.island !== undefined && UNIT_CHECK_ISLANDS.includes(input.island)
    && input.eligible && !input.checkedUnitIds.has(state.unitId) && input.hasQuestions
}

/** 서버 채점 — 클라이언트 정답을 믿지 않는다. 형식이 틀리면 던진다. firstCorrect 0..5, known = 다섯 모두. */
export function gradeUnitCheck(questions: readonly GradedQuizQuestion[], input: unknown): { answers: QuizAnswer[]; firstCorrect: number; known: boolean } {
  const { answers, score } = gradeKidsQuiz(questions, input)
  return { answers, firstCorrect: score, known: score === UNIT_CHECK_SIZE }
}

export type UnitCheckRow = { unit_id: string; answers: unknown; first_correct: number }
/** 「아는 유닛」 — 들머리 확인 다섯 첫 응답이 모두 맞은 유닛. */
export function knownUnitIds(rows: readonly UnitCheckRow[]): string[] {
  return rows.filter(row => row.first_correct === UNIT_CHECK_SIZE).map(row => row.unit_id)
}

/** 같은 응답의 재전송인지(저장된 첫 응답은 바꾸지 않는다). */
export function sameUnitCheckAnswers(saved: unknown, answers: readonly QuizAnswer[]): boolean {
  return Array.isArray(saved) && saved.length === answers.length && answers.every((answer, index) => {
    const row = saved[index] as Partial<QuizAnswer> | null
    return !!row && row.questionId === answer.questionId && row.choiceWord === answer.choiceWord
  })
}

/** 표·칸이 아직 없는 DB — 기능을 끈다. */
export function unitCheckSchemaMissing(error: { code?: string; message?: string } | null | undefined): boolean {
  if (!error) return false
  return error.code === '42P01' || error.code === 'PGRST205' || error.code === '42703' || error.code === 'PGRST204' || /play_unit_checks/.test(error.message ?? '') && /does not exist|Could not find/i.test(error.message ?? '')
}
