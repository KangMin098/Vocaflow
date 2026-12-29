// apps/web/src/app/kids/_data/bundles.ts
import type { KidsCourse, KidsUnit } from '@/components/kids/contracts'
import type { AuthoredKidsQuiz } from './quiz-catalog'
import { isAuthoredQuizQuestion } from './curriculum'

/** Display positions are content addresses, never an alternative mastery scale. */
export interface PlayLevel { id: string; title: string; order: number; vLevel: 0 | 1 | 2; unitIds: string[] }
export interface PlayIsland { id: string; title: string; vLevel: 0 | 1 | 2; levels: PlayLevel[] }
export interface PlayBundleSourceRef { kind: 'book' | 'word_set' | 'compose' | 'comic' | 'video' | 'worksheet' | 'open_video'; id: string; unitId: string }
export interface PlayBundle { schemaVersion: 1; id: string; revision: string; islands: PlayIsland[]; units: KidsUnit[]; courses: KidsCourse[]; quizzes: AuthoredKidsQuiz[]; sourceRefs?: PlayBundleSourceRef[] }
export interface PlayCatalog { units: readonly KidsUnit[]; courses: readonly KidsCourse[]; quizzes: readonly AuthoredKidsQuiz[]; islands: readonly PlayIsland[]; sourceRefs?: readonly PlayBundleSourceRef[]; /** 유닛 들머리 확인 전용 문항(PLAY_METHOD_ALIGNMENT_DESIGN §3.5 — 그 유닛에 없는 같은 규칙 낱말, 검수 뒤 발행). 계약 전이라 아직 채우는 곳이 없다 — 없으면 들머리 확인이 꺼진다. */ unitChecks?: readonly AuthoredKidsQuiz[]; bundle?: { id: string; revision: string }; history?: readonly PlayBundle[] }
const address = (value: unknown): value is string => typeof value === 'string' && /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,99}$/.test(value)

/** Structural gate before media/dictionary gates. Reject dangling, duplicate or reordered nodes. */
export function validatePlayBundle(input: unknown): PlayBundle {
  if (!input || typeof input !== 'object') throw new Error('Invalid Play bundle')
  const bundle = input as PlayBundle
  if (bundle.schemaVersion !== 1 || !address(bundle.id) || !address(bundle.revision) || !Array.isArray(bundle.islands) || !bundle.islands.length || !Array.isArray(bundle.units) || !bundle.units.length || !Array.isArray(bundle.courses) || !Array.isArray(bundle.quizzes)) throw new Error('Invalid Play bundle')
  const ids = (rows: readonly { id: string }[]) => rows.every(row => address(row.id)) && new Set(rows.map(row => row.id)).size === rows.length
  if (!ids(bundle.islands) || !ids(bundle.units) || !ids(bundle.courses) || !ids(bundle.quizzes)) throw new Error('Duplicate Play content address')
  const levels = bundle.islands.flatMap(island => {
    if (![0, 1, 2].includes(island.vLevel) || !Array.isArray(island.levels) || !island.levels.length) throw new Error('Invalid Play island')
    return island.levels
  })
  if (!ids(levels) || levels.some((level,index) => level.order!==index+1 || ![0, 1, 2].includes(level.vLevel) || !Array.isArray(level.unitIds) || !level.unitIds.length)) throw new Error('Invalid Play level')
  const unitIds = levels.flatMap(level => level.unitIds)
  const courseIds = bundle.units.flatMap(unit => unit.courseIds)
  if (unitIds.join('\n') !== bundle.units.map(unit => unit.id).join('\n') || new Set(unitIds).size !== unitIds.length || courseIds.join('\n') !== bundle.courses.map(course => course.id).join('\n') || new Set(courseIds).size !== courseIds.length) throw new Error('Invalid Play hierarchy order')
  for (const unit of bundle.units) {
    if (unit.courseIds.length !== 5 || !Array.isArray(unit.wordIds) || !unit.wordIds.length || !address(unit.quizId)) throw new Error('Invalid Play unit')
    unit.courseIds.forEach((id, day) => {
      const course = bundle.courses.find(course => course.id === id)
      if (!course || course.unitId !== unit.id || course.dayInUnit !== day + 1 || !address(course.revision) || !Array.isArray(course.activities) || course.activities.length < 5 || course.activities.length > 7 || !ids(course.activities)) throw new Error('Invalid Play course')
    })
    const quiz = bundle.quizzes.find(quiz => quiz.id === unit.quizId && quiz.unitId === unit.id)
    if (!quiz || !address(quiz.revision) || !Array.isArray(quiz.questions) || quiz.questions.length !== 5 || !ids(quiz.questions) || quiz.questions.some(question => !isAuthoredQuizQuestion(question))) throw new Error('Invalid Play quiz')
  }
  if (bundle.quizzes.length !== bundle.units.length) throw new Error('Unbound Play quiz')
  if (bundle.sourceRefs !== undefined && (!Array.isArray(bundle.sourceRefs) || bundle.sourceRefs.some(ref => !ref || !['book','word_set','compose','comic','video','worksheet','open_video'].includes(ref.kind) || typeof ref.id !== 'string' || !/^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,179}$/.test(ref.id) || !bundle.units.some(unit => unit.id === ref.unitId)) || new Set(bundle.sourceRefs.map(ref => `${ref.unitId}:${ref.kind}:${ref.id}`)).size !== bundle.sourceRefs.length)) throw new Error('Invalid Play source references')
  return bundle
}

export function catalogCourse(catalog: PlayCatalog, id: string, revision?: string): KidsCourse | undefined {
  return catalog.courses.find(course => course.id === id && (!revision || course.revision === revision)) ?? (revision ? catalog.history?.flatMap(bundle => bundle.courses).find(course => course.id === id && course.revision === revision) : undefined)
}
export function catalogQuiz(catalog: PlayCatalog, unitId: string, revision?: string): AuthoredKidsQuiz | undefined {
  return catalog.quizzes.find(quiz => quiz.unitId === unitId && (!revision || quiz.revision === revision)) ?? (revision ? catalog.history?.flatMap(bundle => bundle.quizzes).find(quiz => quiz.unitId === unitId && quiz.revision === revision) : undefined)
}
