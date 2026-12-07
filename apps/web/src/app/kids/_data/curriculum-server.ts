// apps/web/src/app/kids/_data/curriculum-server.ts
import 'server-only'
import { guardianClient, ownedChild } from './profiles'
import { KIDS_COURSES, KIDS_UNITS } from './catalog'
import { KIDS_UNIT_QUIZZES } from './quiz-catalog'
import { loadKidsCourse, loadKidsUnitQuiz } from './load-course'
import { gradeKidsQuiz, projectCurriculum, unavailableCurriculum, type CurriculumProgress, type CurriculumQuizReceipt, type KidsCurriculumState, type QuizAnswer } from './curriculum'

export const CURRICULUM_ERROR = '코스 기록을 확인하지 못했어요. 다시 열어 주세요.'
/** Explicit rollout: schema failure after enablement must never bypass the new ledger. */
export function kidsCurriculumEnabled(): boolean { return process.env.KIDS_CURRICULUM_ENABLED === '1' }

/** Cookie authentication and child ownership always precede both reads and privileged writes. */
export async function kidsCurriculumContext(childId: string, now = new Date()) {
  if (!kidsCurriculumEnabled()) throw new Error(CURRICULUM_ERROR)
  const { db, guardianId } = await guardianClient()
  await ownedChild(db, guardianId, childId)
  const [progressResult, quizResult] = await Promise.all([
    db.from('kids_curriculum_progress').select('child_id,guardian_id,course_id,revision,ordinal,activity_index,completed_at', { count: 'exact' }).eq('child_id', childId).eq('guardian_id', guardianId).order('ordinal'),
    db.from('kids_curriculum_quiz_receipts').select('id,child_id,guardian_id,unit_id,revision,attempt_no,answers,score,assisted,submitted_at,support_answers,support_completed_at', { count: 'exact' }).eq('child_id', childId).eq('guardian_id', guardianId).order('attempt_no'),
  ])
  if (progressResult.error || quizResult.error || !Array.isArray(progressResult.data) || !Array.isArray(quizResult.data) || progressResult.count !== progressResult.data.length || quizResult.count !== quizResult.data.length) throw new Error(CURRICULUM_ERROR)
  const progress: CurriculumProgress[] = progressResult.data
  const quizzes: CurriculumQuizReceipt[] = quizResult.data
  for (const row of progressResult.data) {
    const course = KIDS_COURSES.find(course => course.id === row.course_id)
    if (row.child_id !== childId || row.guardian_id !== guardianId || !course || course.revision !== row.revision) throw new Error(CURRICULUM_ERROR)
  }
  for (const row of quizResult.data) {
    const authored = KIDS_UNIT_QUIZZES.find(quiz => quiz.unitId === row.unit_id)
    if (row.child_id !== childId || row.guardian_id !== guardianId || !authored || authored.revision !== row.revision || gradeKidsQuiz(authored.questions, row.answers).score !== row.score) throw new Error(CURRICULUM_ERROR)
    if (!Array.isArray(row.support_answers) || row.support_answers.length > 5 || (row.support_answers.length === 5) !== (row.support_completed_at !== null) || (row.score >= 4 && row.support_answers.length)) throw new Error(CURRICULUM_ERROR)
    row.support_answers.forEach((answer: QuizAnswer, index: number) => {
      const question = authored.questions[index]
      if (!answer || Object.keys(answer).sort().join(',') !== 'choiceWord,questionId' || answer.questionId !== question.id || answer.choiceWord !== question.answer) throw new Error(CURRICULUM_ERROR)
    })
  }
  const state = projectCurriculum(KIDS_UNITS, progress, quizzes, now)
  if (state.status === 'quiz' || state.status === 'support') {
    const available = await loadKidsUnitQuiz(state.unitId!)
    if (!available.quiz) throw new Error(CURRICULUM_ERROR)
    state.quiz = available.quiz
  } else if (state.courseId) {
    const available = await loadKidsCourse(state.courseId)
    if (!available.course) throw new Error(CURRICULUM_ERROR)
  }
  return { db, guardianId, progress, quizzes, state }
}

export async function loadKidsCurriculum(childId: string): Promise<KidsCurriculumState> {
  try { return (await kidsCurriculumContext(childId)).state }
  catch { return unavailableCurriculum() }
}
