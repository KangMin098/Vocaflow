// apps/web/src/app/kids/_data/curriculum-server.ts
import 'server-only'
import { guardianClient, ownedChild } from './profiles'
import { loadPlayCatalog, playBundlesEnabled } from './bundle-server'
import { catalogCourse, catalogQuiz } from './bundles'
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
  const catalog = await loadPlayCatalog(childId)
  const [progressResult, quizResult] = await Promise.all([
    db.from('kids_curriculum_progress').select('child_id,guardian_id,course_id,revision,ordinal,activity_index,completed_at', { count: 'exact' }).eq('child_id', childId).eq('guardian_id', guardianId).order('ordinal'),
    db.from('kids_curriculum_quiz_receipts').select('id,child_id,guardian_id,unit_id,revision,attempt_no,answers,score,assisted,submitted_at,support_answers,support_completed_at', { count: 'exact' }).eq('child_id', childId).eq('guardian_id', guardianId).order('attempt_no'),
  ])
  if (progressResult.error || quizResult.error || !Array.isArray(progressResult.data) || !Array.isArray(quizResult.data) || progressResult.count !== progressResult.data.length || quizResult.count !== quizResult.data.length) throw new Error(CURRICULUM_ERROR)
  const progress: CurriculumProgress[] = progressResult.data
  const quizzes: CurriculumQuizReceipt[] = quizResult.data
  for (const row of progressResult.data) {
    const course = catalogCourse(catalog, row.course_id, row.revision)
    if (row.child_id !== childId || row.guardian_id !== guardianId || !course || course.revision !== row.revision) throw new Error(CURRICULUM_ERROR)
  }
  for (const row of quizResult.data) {
    const authored = catalogQuiz(catalog, row.unit_id, row.revision)
    if (row.child_id !== childId || row.guardian_id !== guardianId || !authored || authored.revision !== row.revision || gradeKidsQuiz(authored.questions, row.answers).score !== row.score) throw new Error(CURRICULUM_ERROR)
    if (!Array.isArray(row.support_answers) || row.support_answers.length > 5 || (row.support_answers.length === 5) !== (row.support_completed_at !== null) || (row.score >= 4 && row.support_answers.length)) throw new Error(CURRICULUM_ERROR)
    row.support_answers.forEach((answer: QuizAnswer, index: number) => {
      const question = authored.questions[index]
      if (!answer || Object.keys(answer).sort().join(',') !== 'choiceWord,questionId' || answer.questionId !== question.id || answer.choiceWord !== question.answer) throw new Error(CURRICULUM_ERROR)
    })
  }
  const counts = new Map([...catalog.courses, ...(catalog.history?.flatMap(bundle => bundle.courses) ?? [])].map(course => [`${course.id}:${course.revision}`, course.activities.length]))
  let startOrdinal:number|undefined
  let starts:{course_id:string;revision:string}[]=[]
  if(playBundlesEnabled()) {
    const assignment=await db.from('play_level_assignments').select('start_ordinal').eq('child_id',childId).eq('guardian_id',guardianId).order('created_at',{ascending:false}).order('id',{ascending:false}).limit(1).maybeSingle()
    if(assignment.error) throw new Error(CURRICULUM_ERROR)
    startOrdinal=assignment.data?.start_ordinal
    const startResult=await db.from('kids_course_starts').select('course_id,revision,child_id,guardian_id',{count:'exact'}).eq('child_id',childId).eq('guardian_id',guardianId).order('course_id')
    if(startResult.error||!Array.isArray(startResult.data)||startResult.count!==startResult.data.length||startResult.data.some(row=>row.child_id!==childId||row.guardian_id!==guardianId||!catalogCourse(catalog,row.course_id,row.revision))) throw new Error(CURRICULUM_ERROR)
    starts=startResult.data
  }
  const state = projectCurriculum(catalog.units, progress, quizzes, now, counts, startOrdinal)
  if(playBundlesEnabled()&&!['quiz','support'].includes(state.status)) {
    const levels=catalog.islands.flatMap(island=>island.levels)
    for(let index=1;index<=levels.length;index++) {
      const boundary=index===levels.length?catalog.courses.length:catalog.units.findIndex(unit=>unit.id===levels[index].unitIds[0])*5
      if((startOrdinal??0)>=boundary||!levels[index-1].unitIds.every(id=>catalog.units.find(unit=>unit.id===id)?.courseIds.every(courseId=>progress.some(row=>row.course_id===courseId&&row.completed_at)))) continue
      const result=await db.from('play_assessment_receipts').select('id').eq('child_id',childId).eq('guardian_id',guardianId).eq('kind','promotion').eq('level_id',levels[index-1].id).gte('score',4).limit(1)
      if(result.error||!Array.isArray(result.data)) throw new Error(CURRICULUM_ERROR)
      if(!result.data.length) {
        const previous=catalog.courses[boundary-1],receipt=progress.find(row=>row.course_id===previous.id)
        if(!receipt) throw new Error(CURRICULUM_ERROR)
        Object.assign(state,{status:'done_today',courseId:previous.id,unitId:previous.unitId,dayInUnit:5,activityIndex:receipt.activity_index,promotionLevelId:levels[index-1].id})
        break
      }
    }
  }
  if(playBundlesEnabled()) state.courseRevisions=Object.fromEntries([...starts,...progress].map(row=>[row.course_id,row.revision]))
  if (state.courseId) {
    const row = progress.find(row => row.course_id === state.courseId)
    let revision = row?.revision
    if (playBundlesEnabled() && !revision) revision=starts.find(row=>row.course_id===state.courseId)?.revision
    const course = catalogCourse(catalog, state.courseId, revision)
    if (!course) throw new Error(CURRICULUM_ERROR)
    state.courseRevision = course.revision
  }
  if (state.status === 'quiz' || state.status === 'support') {
    const prior = quizzes.filter(row => row.unit_id === state.unitId).at(-1)
    const available = await loadKidsUnitQuiz(state.unitId!, prior?.revision, childId)
    if (!available.quiz) throw new Error(CURRICULUM_ERROR)
    state.quiz = available.quiz
  } else if (state.courseId) {
    const available = await loadKidsCourse(state.courseId, state.courseRevision, childId)
    if (!available.course) throw new Error(CURRICULUM_ERROR)
  }
  return { db, guardianId, progress, quizzes, state, catalog }
}

export async function loadKidsCurriculum(childId: string): Promise<KidsCurriculumState> {
  try { return (await kidsCurriculumContext(childId)).state }
  catch { return unavailableCurriculum() }
}
