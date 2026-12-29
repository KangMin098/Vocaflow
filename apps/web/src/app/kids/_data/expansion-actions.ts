// apps/web/src/app/kids/_data/expansion-actions.ts
'use server'
import { createAdminClient } from '@/lib/supabase/admin'
import type { SupabaseClient } from '@supabase/supabase-js'
import { guardianClient, ownedChild, UUID } from './profiles'
import { loadPlayCatalog, playBundlesEnabled } from './bundle-server'
import { catalogQuiz } from './bundles'
import { loadKidsUnitQuiz } from './load-course'
import { gradeKidsQuiz, judgeQuizResponse, type QuizAnswer } from './curriculum'
import { kidsCurriculumContext } from './curriculum-server'
import { kidsBookIdentity } from './rewards'
import { promotionSupportDue, unavailablePlayExpansion, type PlayAssessment, type PlayExpansionState } from './expansion'

const errorMessage = '기록을 확인하지 못했어요. 다시 열어 주세요.'
async function context(childId: string) {
  if (!playBundlesEnabled()) throw new Error(errorMessage)
  const { db, guardianId } = await guardianClient()
  await ownedChild(db, guardianId, childId)
  return { db, guardianId }
}
async function rows(db: SupabaseClient, table: string, childId: string, guardianId: string) {
  const result = await db.from(table).select('*', { count: 'exact' }).eq('child_id', childId).eq('guardian_id', guardianId).order('created_at').order('id')
  if (result.error || !Array.isArray(result.data) || result.count !== result.data.length || result.data.some(row => row.child_id !== childId || row.guardian_id !== guardianId)) throw new Error(errorMessage)
  return result.data
}
export async function loadPlayExpansion(childId: string): Promise<PlayExpansionState> {
  try {
    const { db, guardianId } = await context(childId)
    const [favorites,praise,assessments,adjustments] = await Promise.all(['play_book_favorites','play_praise','play_assessment_receipts','play_level_assignments'].map(table => rows(db,table,childId,guardianId)))
    return { available: true, favorites: favorites.filter(row => row.favorite === true).map(row => row.book_id), praise: praise.map(row => ({id:row.id,kind:row.kind,createdAt:row.created_at,openedAt:row.opened_at})), assessments: assessments.map(row => ({id:row.id,kind:row.kind,levelId:row.level_id,quizRevision:row.quiz_revision,score:row.score,answers:row.answers,submittedAt:row.created_at,assisted:row.assisted===true,supportAnswers:Array.isArray(row.support_answers)?row.support_answers:[],supportCompletedAt:row.support_completed_at??null})), adjustments: adjustments.map(row => ({id:row.id,levelId:row.level_id,source:row.source,createdAt:row.created_at,startOrdinal:row.start_ordinal})) }
  } catch { return unavailablePlayExpansion() }
}
async function write(childId: string, args: Record<string,unknown>): Promise<PlayExpansionState> {
  const { guardianId } = await context(childId)
  const service = createAdminClient() as unknown as SupabaseClient
  const result = await service.rpc('play_expansion_write',{p_guardian:guardianId,p_child:childId,...args})
  if (result.error) throw new Error(errorMessage)
  const actual = await loadPlayExpansion(childId)
  if (!actual.available) throw new Error(errorMessage)
  return actual
}
export async function setPlayBookFavorite(childId: string, bookId: string, favorite: boolean): Promise<PlayExpansionState> {
  await context(childId)
  const catalog = await loadPlayCatalog(childId)
  if (typeof favorite !== 'boolean' || !catalog.courses.some(course => { try { return kidsBookIdentity(course).bookId===bookId } catch {return false} })) throw new Error(errorMessage)
  const actual=await write(childId,{p_operation:'favorite',p_key:bookId,p_value:favorite})
  if (actual.favorites.includes(bookId)!==favorite) throw new Error(errorMessage)
  return actual
}
export async function sendPlayPraise(childId: string, kind: 'sun'|'heart'|'hug', requestId: string): Promise<PlayExpansionState> {
  if (!UUID.test(requestId) || !['sun','heart','hug'].includes(kind)) throw new Error(errorMessage)
  const actual=await write(childId,{p_operation:'praise',p_key:kind,p_request:requestId})
  if (!actual.praise.some(row=>row.id===requestId&&row.kind===kind)) throw new Error(errorMessage)
  return actual
}
export async function openPlayPraise(childId: string,praiseId:string):Promise<PlayExpansionState> {
  if (!UUID.test(praiseId)) throw new Error(errorMessage)
  const actual=await write(childId,{p_operation:'praise_open',p_request:praiseId})
  if (!actual.praise.some(row=>row.id===praiseId&&row.openedAt!==null)) throw new Error(errorMessage)
  return actual
}
export async function setPlayLevel(childId:string,levelId:string,requestId:string):Promise<PlayExpansionState> {
  if (!UUID.test(requestId)) throw new Error(errorMessage)
  await context(childId)
  if (!(await loadPlayCatalog(childId)).islands.flatMap(island=>island.levels).some(level=>level.id===levelId)) throw new Error(errorMessage)
  const actual=await write(childId,{p_operation:'level',p_key:levelId,p_request:requestId})
  if (!actual.adjustments.some(row=>row.id===requestId&&row.levelId===levelId)) throw new Error(errorMessage)
  return actual
}
export async function loadPlayAssessment(childId:string,kind:'placement'|'promotion',levelId?:string):Promise<PlayAssessment|null> {
  const context=await kidsCurriculumContext(childId)
  if (!playBundlesEnabled() || !['placement','promotion'].includes(kind)) throw new Error(errorMessage)
  const catalog=await loadPlayCatalog(childId), levels=catalog.islands.flatMap(island=>island.levels)
  const level=levels.find(level=>level.id===levelId)??(levelId?undefined:levels[0])
  if (!level) return null
  const unitId=level.unitIds.at(-1)!
  if (kind==='promotion') {
    const full=level.unitIds.every(id=>context.quizzes.some(row=>row.unit_id===id&&row.score>=4))
    const perfect=context.quizzes.filter(row=>level.unitIds.includes(row.unit_id)&&row.attempt_no===1&&!row.assisted&&row.score===5)
    if (!full&&new Set(perfect.map(row=>row.unit_id)).size<3) return null
  }
  const quiz=await loadKidsUnitQuiz(unitId,undefined,childId)
  if (!quiz.quiz) return null
  const state=await loadPlayExpansion(childId)
  if (!state.available) throw new Error(errorMessage)
  const previous=state.assessments.filter(row=>row.kind===kind&&row.levelId===level.id&&row.quizRevision===quiz.quiz!.revision)
  const attempt=kind==='promotion'&&(previous.at(-1)?.score??-1)>=4?previous.length:previous.length+1
  const support=kind==='promotion'?promotionSupportDue(previous):null
  return {id:`${kind}:${level.id}:${quiz.quiz.revision}:${attempt}`,kind,levelId:level.id,quiz:quiz.quiz,...(support?{support}:{})}
}
export async function submitPlayAssessment(childId:string,assessmentId:string,answers:QuizAnswer[]):Promise<PlayExpansionState> {
  const [kind,levelId,revision,attempt,...extra]=assessmentId.split(':')
  if (extra.length || !/^[1-9][0-9]*$/.test(attempt??'') || !['placement','promotion'].includes(kind)) throw new Error(errorMessage)
  const assessment=await loadPlayAssessment(childId,kind as 'placement'|'promotion',levelId)
  const prior=(await loadPlayExpansion(childId)).assessments.find(row=>row.id===assessmentId)
  if (!assessment||(!prior&&assessment.id!==assessmentId)||assessment.quiz.revision!==revision) throw new Error(errorMessage)
  const quiz=catalogQuiz(await loadPlayCatalog(childId),assessment.quiz.unitId,revision)
  if (!quiz) throw new Error(errorMessage)
  const grade=gradeKidsQuiz(quiz.questions,answers)
  const actual=await write(childId,{p_operation:'assessment',p_key:assessmentId,p_answers:grade.answers})
  if (!actual.assessments.some(row=>row.id===assessmentId&&row.score===grade.score&&row.answers.every((answer,index)=>answer.questionId===grade.answers[index].questionId&&answer.choiceWord===grade.answers[index].choiceWord))) throw new Error(errorMessage)
  return actual
}
/**
 * 승급 도움 한 칸(M7 1) — 두 번 못 넘은 뒤 한 번 보는 도움 화면. 맞힌 응답만 서버가 적고, 틀리면 적지 않고 다시 듣게 한다.
 * 도움은 점수가 아니다. 다섯 칸을 마치면 다음 시도가 「도움 받음」으로 열린다.
 */
export async function submitPlayAssessmentSupport(childId:string,attemptId:string,questionId:string,choiceWord:string):Promise<{correct:boolean;state:PlayExpansionState}> {
  const [kind,levelId,revision,attempt,...extra]=attemptId.split(':')
  if (extra.length||kind!=='promotion'||attempt!=='2'||typeof questionId!=='string'||typeof choiceWord!=='string') throw new Error(errorMessage)
  const assessment=await loadPlayAssessment(childId,'promotion',levelId)
  if (!assessment?.support||assessment.support.attemptId!==attemptId||assessment.quiz.revision!==revision) throw new Error(errorMessage)
  const quiz=catalogQuiz(await loadPlayCatalog(childId),assessment.quiz.unitId,revision)
  const question=quiz?.questions[assessment.support.index]
  if (!question||question.id!==questionId) throw new Error(errorMessage)
  const judged=judgeQuizResponse(question,choiceWord)
  if (!judged.valid) throw new Error(errorMessage)
  if (!judged.correct) return {correct:false,state:await loadPlayExpansion(childId)}
  const actual=await write(childId,{p_operation:'assessment_support',p_key:attemptId,p_answers:[{questionId,choiceWord}]})
  if (!actual.assessments.some(row=>row.id===attemptId&&row.supportAnswers?.some(answer=>answer.questionId===questionId&&answer.choiceWord===choiceWord))) throw new Error(errorMessage)
  return {correct:true,state:actual}
}
