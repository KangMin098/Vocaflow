// apps/web/src/app/kids/_data/curriculum.ts
import { QUIZ_SPEAK_PRACTICE, isQuizPieceResponse, quizSkill, type KidsUnitQuiz, type KidsUnitQuizQuestion } from '@/components/kids/contracts'
import type { MottoSkill } from '@/lib/play-content/motto'

export interface CurriculumUnit { id: string; title: string; courseIds: readonly string[] }
export interface CurriculumProgress { course_id: string; revision: string; ordinal: number; activity_index: number; completed_at: string | null }
export interface CurriculumQuizReceipt { id: string; unit_id: string; revision: string; attempt_no: number; answers: QuizAnswer[]; score: number; assisted: boolean; submitted_at: string; support_answers: QuizAnswer[]; support_completed_at: string | null }
export interface QuizAnswer { questionId: string; choiceWord: string }
export interface KidsQuizSummary { attemptId: string; score: number; passed: boolean; assisted: boolean }
export interface KidsCurriculumState {
  status: 'course' | 'done_today' | 'quiz' | 'support' | 'complete' | 'unavailable'
  unitId: string | null
  dayInUnit: number
  courseId: string | null
  activityIndex: number
  completedCourseIds: string[]
  quizAttemptNo: number
  supportIndex?: number
  quiz?: KidsUnitQuiz
  lastQuiz?: KidsQuizSummary
  courseRevision?: string
  courseRevisions?: Record<string,string>
  promotionLevelId?: string
}
export const unavailableCurriculum = (): KidsCurriculumState => ({ status: 'unavailable', unitId: null, dayInUnit: 0, courseId: null, activityIndex: 0, completedCourseIds: [], quizAttemptNo: 1 })
export function kstDate(instant: string | Date): string {
  const time = new Date(instant).getTime()
  if (!Number.isFinite(time)) throw new Error('Invalid curriculum time')
  return new Date(time + 9 * 60 * 60 * 1000).toISOString().slice(0, 10)
}

/** Calendar days never advance a course: only actual completion receipts do. */
export function projectCurriculum(units: readonly CurriculumUnit[], progress: readonly CurriculumProgress[], quizzes: readonly CurriculumQuizReceipt[], now: Date, activityCounts: ReadonlyMap<string, number> = new Map(), startOrdinal?: number): KidsCurriculumState {
  const courses = units.flatMap(unit => unit.courseIds)
  if (!units.length || new Set(units.map(unit => unit.id)).size !== units.length || units.some(u => u.courseIds.length !== 5) || new Set(courses).size !== courses.length) throw new Error('Invalid curriculum')
  if (quizzes.some(row => !units.some(unit => unit.id === row.unit_id))) throw new Error('Unknown quiz unit')
  if (startOrdinal !== undefined) {
    if (!Number.isInteger(startOrdinal) || startOrdinal < 0 || startOrdinal >= courses.length || startOrdinal % 5 !== 0) throw new Error('Invalid level assignment')
    for(const row of progress) {
      const count=activityCounts.get(`${row.course_id}:${row.revision}`)??activityCounts.get(row.course_id)??5
      if(courses[row.ordinal]!==row.course_id||!Number.isInteger(row.activity_index)||row.activity_index<0||row.activity_index>count||(row.activity_index===count)!==(row.completed_at!==null)) throw new Error('Invalid progress receipt')
      if(row.completed_at) kstDate(row.completed_at)
    }
    const activeUnits=units.slice(startOrdinal/5), activeIds=new Set(activeUnits.map(unit=>unit.id))
    const shifted=progress.filter(row=>row.ordinal>=startOrdinal).map(row=>({...row,ordinal:row.ordinal-startOrdinal}))
    let contiguous=0
    while(shifted.some(row=>row.ordinal===contiguous&&row.completed_at)) contiguous++
    const state=projectCurriculum(activeUnits,shifted.filter(row=>row.ordinal<=contiguous),quizzes.filter(row=>activeIds.has(row.unit_id)&&activeUnits.findIndex(unit=>unit.id===row.unit_id)*5+5<=contiguous),now,activityCounts)
    state.completedCourseIds=progress.filter(row=>row.completed_at).map(row=>row.course_id)
    if(state.status==='course') {
      const completedToday=progress.filter(row=>row.completed_at&&kstDate(row.completed_at)>=kstDate(now)).at(-1)
      if(completedToday) {
        const unit=units[Math.floor(completedToday.ordinal/5)]
        return {...state,status:'done_today',courseId:completedToday.course_id,unitId:unit.id,dayInUnit:completedToday.ordinal%5+1,activityIndex:completedToday.activity_index}
      }
    }
    return state
  }
  if (quizzes.some(row => !units.some(unit => unit.id === row.unit_id))) throw new Error('Unknown quiz unit')
  const byOrdinal = new Map<number, CurriculumProgress>()
  for (const row of progress) {
    const count = activityCounts.get(`${row.course_id}:${row.revision}`) ?? activityCounts.get(row.course_id) ?? 5
    if (!Number.isInteger(count) || count < 5 || count > 7 || courses[row.ordinal] !== row.course_id || byOrdinal.has(row.ordinal) || !Number.isInteger(row.activity_index) || row.activity_index < 0 || row.activity_index > count || (row.activity_index === count) !== (row.completed_at !== null)) throw new Error('Invalid progress receipt')
    if (row.completed_at) kstDate(row.completed_at)
    byOrdinal.set(row.ordinal, row)
  }
  let completed = 0
  while (byOrdinal.get(completed)?.completed_at) completed++
  if (progress.some(row => row.ordinal > completed)) throw new Error('Noncontiguous course receipts')
  const completedCourseIds = courses.slice(0, completed)
  if (quizzes.some(row => (units.findIndex(unit => unit.id === row.unit_id) + 1) * 5 > completed)) throw new Error('Quiz before courses')
  const today = kstDate(now)
  const completedToday = progress.some(row => row.completed_at && kstDate(row.completed_at) >= today)
  for (let unitIndex = 0; unitIndex < units.length; unitIndex++) {
    const unit = units[unitIndex]
    const rows = quizzes.filter(row => row.unit_id === unit.id).sort((a, b) => a.attempt_no - b.attempt_no)
    if (rows.some((row, index) => row.attempt_no !== index + 1 || row.assisted !== (index > 0) || !Number.isInteger(row.score) || row.score < 0 || row.score > 5 || (index > 0 && (!rows[index - 1].support_completed_at || rows[index - 1].score >= 4)))) throw new Error('Invalid quiz sequence')
    if (completed < (unitIndex + 1) * 5) {
      if (rows.length) throw new Error('Quiz before courses')
      const ordinal = completedToday ? Math.max(0, completed - 1) : completed
      return { status: completedToday ? 'done_today' : 'course', unitId: units[Math.floor(ordinal / 5)].id, dayInUnit: ordinal % 5 + 1, courseId: courses[ordinal], activityIndex: byOrdinal.get(ordinal)?.activity_index ?? 0, completedCourseIds, quizAttemptNo: 1 }
    }
    const last = rows.at(-1)
    if (!last || last.score < 4) {
      if (completed > (unitIndex + 1) * 5) throw new Error('Course before quiz pass')
      return { status: last && !last.support_completed_at ? 'support' : 'quiz', unitId: unit.id, dayInUnit: 5, courseId: unit.courseIds[4], activityIndex: byOrdinal.get(unitIndex * 5 + 4)!.activity_index, completedCourseIds, quizAttemptNo: (last?.attempt_no ?? 0) + 1, ...(last ? { supportIndex: last.support_answers.length, lastQuiz: { attemptId: last.id, score: last.score, passed: false, assisted: last.assisted } } : {}) }
    }
  }
  return { status: 'complete', unitId: units.at(-1)!.id, dayInUnit: 5, courseId: courses.at(-1)!, activityIndex: byOrdinal.get(courses.length - 1)!.activity_index, completedCourseIds, quizAttemptNo: 1 }
}

/** 서버가 채점하는 문항 — 공개 문항 + 서버에만 있는 정답. */
export type GradedQuizQuestion = Pick<KidsUnitQuizQuestion, 'id' | 'skill' | 'pieces' | 'join'> & { answer: string; choices: readonly { word: string }[]; target?: { word: string } }

/**
 * 응답 한 건의 판정(첫 응답만). valid=false 면 위조·형식 오류.
 * 말하기는 인식기가 확인(target)했든 연습(QUIZ_SPEAK_PRACTICE)이든 틀림이 아니다 — confirmed 로만 가른다.
 */
export function judgeQuizResponse(question: GradedQuizQuestion, choiceWord: string): { valid: boolean; correct: boolean; confirmed?: boolean } {
  switch (quizSkill(question)) {
    case 'speak': {
      const confirmed = !!question.target && choiceWord === question.target.word && choiceWord === question.answer
      return confirmed || choiceWord === QUIZ_SPEAK_PRACTICE ? { valid: true, correct: true, confirmed } : { valid: false, correct: false }
    }
    case 'write': return isQuizPieceResponse(question, choiceWord) ? { valid: true, correct: choiceWord === question.answer } : { valid: false, correct: false }
    default: return question.choices.some(choice => choice.word === choiceWord) ? { valid: true, correct: choiceWord === question.answer } : { valid: false, correct: false }
  }
}

/** 작성된 문항의 정답이 그 기능의 응답으로 낼 수 있는 값인지(발행 전 검사). */
export function isAuthoredQuizQuestion(question: GradedQuizQuestion): boolean {
  if (!question || typeof question.answer !== 'string' || !Array.isArray(question.choices)) return false
  switch (quizSkill(question)) {
    case 'speak': return question.choices.length === 0 && !!question.target && question.target.word === question.answer
    case 'write': return question.choices.length === 0 && isQuizPieceResponse(question, question.answer)
    default: return question.choices.filter(choice => choice.word === question.answer).length === 1
  }
}

export function gradeKidsQuiz(questions: readonly GradedQuizQuestion[], input: unknown): { answers: QuizAnswer[]; score: number } {
  if (questions.length !== 5 || !Array.isArray(input) || input.length !== 5) throw new Error('다섯 문항의 응답을 확인해 주세요.')
  const answers = questions.map((question, index) => {
    const answer = input[index]
    if (!answer || Object.keys(answer).sort().join(',') !== 'choiceWord,questionId' || answer.questionId !== question.id || typeof answer.choiceWord !== 'string' || !judgeQuizResponse(question, answer.choiceWord).valid) throw new Error('문항과 응답을 확인해 주세요.')
    return { questionId: question.id, choiceWord: answer.choiceWord }
  })
  return { answers, score: answers.filter((answer, index) => judgeQuizResponse(questions[index], answer.choiceWord).correct).length }
}

/**
 * 기능별 퀴즈 결과(보호자·화면 표시용). 계단(independentStair)에는 넣지 않는다 —
 * 유닛 퀴즈는 그 유닛에서 배운 낱말·문장을 다시 묻기 때문에 unseen 이 아니다(§7.1: independent && unseen 일 때만 근거).
 */
export function quizSkillResults(questions: readonly GradedQuizQuestion[], answers: readonly QuizAnswer[]): Partial<Record<MottoSkill, { asked: number; correct: number; confirmed: number }>> {
  const out: Partial<Record<MottoSkill, { asked: number; correct: number; confirmed: number }>> = {}
  questions.forEach((question, index) => {
    const answer = answers[index]
    if (!answer || answer.questionId !== question.id) return
    const verdict = judgeQuizResponse(question, answer.choiceWord)
    const row = out[quizSkill(question)] ??= { asked: 0, correct: 0, confirmed: 0 }
    row.asked += 1
    if (verdict.correct) row.correct += 1
    if (verdict.confirmed) row.confirmed += 1
  })
  return out
}
