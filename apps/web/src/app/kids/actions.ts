// apps/web/src/app/kids/actions.ts
'use server'
import { cookies } from 'next/headers'
import { revalidatePath } from 'next/cache'
import { playRequest } from '@/lib/play-api/context'
import { PLAY_APP_PATH } from '@/lib/brand'
import type { KidsAttempt, KidsCourse, KidsProfile } from '@/components/kids/contracts'
import { buildReceiptResponse, PRIOR_RECEIPT_COLUMNS, seenMaterialIfComplete, stairOfCourse, type PriorReceiptRow } from './_data/receipt-response'
import { guardianClient, KIDS_PROFILE_COOKIE, ownedChild } from './_data/profiles'
import { loadKidsCourse } from './_data/load-course'
import { createAdminClient } from '@/lib/supabase/admin'
import type { SupabaseClient } from '@supabase/supabase-js'
import { KIDS_UNITS } from './_data/catalog'
import { KIDS_UNIT_QUIZZES } from './_data/quiz-catalog'
import { CURRICULUM_ERROR, kidsCurriculumContext, kidsCurriculumEnabled } from './_data/curriculum-server'
import { gradeKidsQuiz, judgeQuizResponse, type KidsCurriculumState, type QuizAnswer } from './_data/curriculum'
import { kidsRewardsEnabled } from './_data/rewards-server'
import { beginKidsCourse } from './_data/rewards-actions'
import { playBundlesEnabled } from './_data/bundle-server'
import { catalogQuiz } from './_data/bundles'

/** 새 아이 id 를 돌려준다(패드 앱은 쿠키 대신 이 id 로 아이를 고른다). */
export async function createKidsProfile(input: Omit<KidsProfile, 'id'> & { guardianConsent: boolean }): Promise<string> {
  const { db } = await guardianClient()
  if (input.guardianConsent !== true) throw new Error('보호자 동의가 필요합니다.')
  const name = typeof input.name === 'string' ? input.name.trim() : ''
  if (!name || name.length > 20 || !['seed', 'shell', 'leaf'].includes(input.avatar)) throw new Error('이름과 얼굴을 확인해 주세요.')
  const { data, error } = await db.rpc('create_kids_child_profile', { p_display_name: name, p_avatar: input.avatar, p_guardian_consent: true })
  if (error || !data) throw new Error('프로필을 저장하지 못했습니다.')
  if (!playRequest()) (await cookies()).set(KIDS_PROFILE_COOKIE, data, { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/', maxAge: 60 * 60 * 24 * 365 })
  revalidatePath('/kids', 'layout')
  revalidatePath(PLAY_APP_PATH, 'layout')
  return data
}

export async function selectKidsProfile(profile: KidsProfile): Promise<void> {
  const { db, guardianId } = await guardianClient()
  await ownedChild(db, guardianId, profile.id)
  // 패드 앱은 고른 아이를 앱이 들고 X-Play-Child 로 보낸다 — API 응답에 쿠키를 싣지 않는다.
  if (!playRequest()) (await cookies()).set(KIDS_PROFILE_COOKIE, profile.id, { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/', maxAge: 60 * 60 * 24 * 365 })
  revalidatePath('/kids', 'layout')
  revalidatePath(PLAY_APP_PATH, 'layout')
}

export async function loadKidsProgress(childId: string, courseId: string, revision: string): Promise<number> {
  if (!kidsCurriculumEnabled()) {
    const { db, guardianId } = await guardianClient()
    await ownedChild(db, guardianId, childId)
    if (courseId !== 'sun-moon-v0-01' || revision !== '1') throw new Error(CURRICULUM_ERROR)
    const { data, error } = await db.from('kids_course_progress').select('activity_index').eq('child_id', childId).eq('guardian_id', guardianId).eq('course_id', courseId).eq('revision', revision).maybeSingle()
    if (error) throw new Error('이어할 위치를 읽지 못했습니다.')
    return data?.activity_index ?? 0
  }
  const context = await kidsCurriculumContext(childId)
  const row = context.progress.find(row => row.course_id === courseId && row.revision === revision)
  if (!row && context.state.courseId !== courseId) throw new Error(CURRICULUM_ERROR)
  return row?.activity_index ?? 0
}

export async function saveKidsProgress(childId: string, courseId: string, revision: string, activityIndex: number, attempt?: KidsAttempt): Promise<void> {
  if (!kidsCurriculumEnabled()) {
    const { db, guardianId } = await guardianClient()
    await ownedChild(db, guardianId, childId)
    const { course } = await loadKidsCourse('sun-moon-v0-01')
    if (!course || course.id !== courseId || course.revision !== revision || !Number.isInteger(activityIndex) || activityIndex < 0 || activityIndex > course.activities.length) throw new Error(CURRICULUM_ERROR)
    const { error } = await db.from('kids_course_progress').upsert({ child_id: childId, guardian_id: guardianId, course_id: courseId, revision, activity_index: activityIndex }, { onConflict: 'child_id,course_id,revision' })
    if (error) throw new Error('이어할 위치를 저장하지 못했습니다.')
    return
  }
  const context = await kidsCurriculumContext(childId)
  const { guardianId, state, progress } = context
  const { course } = await loadKidsCourse(courseId, revision, childId)
  if (!course || course.id !== courseId || course.revision !== revision || !Number.isInteger(activityIndex) || activityIndex < 0 || activityIndex > course.activities.length) throw new Error('코스와 진행 위치를 확인하지 못했습니다.')
  const previous = progress.find(row => row.course_id === courseId)
  if (previous && previous.revision === revision && activityIndex <= previous.activity_index) return
  if (state.status !== 'course' || state.courseId !== courseId || activityIndex !== state.activityIndex + 1) throw new Error(CURRICULUM_ERROR)
  if (kidsRewardsEnabled()) await beginKidsCourse(childId, courseId, revision)
  if (state.courseRevision && state.courseRevision !== revision) throw new Error(CURRICULUM_ERROR)
  const ordinal = (context.catalog?.units ?? KIDS_UNITS).flatMap(unit => unit.courseIds).indexOf(courseId)
  let activityReceipt: Record<string,unknown> | undefined
  if (playBundlesEnabled()) {
    const activity=course.activities[activityIndex-1]
    if (!attempt || attempt.activityId!==activity.id || attempt.kind!==activity.kind || typeof attempt.assisted!=='boolean') throw new Error(CURRICULUM_ERROR)
    const seen=await priorMaterial(context.db,guardianId,childId,context.catalog?.courses??[],context.catalog?.history?.flatMap(bundle=>bundle.courses)??[])
    try { activityReceipt=buildReceiptResponse(activity,attempt,{seen,stair:stairOfCourse(course,context.catalog?.islands),now:new Date()}) } catch { throw new Error(CURRICULUM_ERROR) }
  }
  // Bounded learner writer: normal cookie auth + owned child + canonical current course above.
  const service = createAdminClient() as unknown as SupabaseClient
  const { error } = await service.rpc(playBundlesEnabled() ? 'play_curriculum_write' : 'kids_curriculum_write', { p_guardian: guardianId, p_child: childId, p_operation: 'course', p_ordinal: ordinal, p_revision: revision, p_activity_index: activityIndex, ...(activityReceipt?{p_answers:activityReceipt}:{}) })
  if (error) throw new Error('이어할 위치를 저장하지 못했습니다.')
  if(playBundlesEnabled()) {
    const actual=await kidsCurriculumContext(childId)
    const saved=actual.progress.find(row=>row.course_id===courseId&&row.revision===revision)
    if(actual.guardianId!==guardianId||!saved||saved.activity_index<activityIndex) throw new Error('이어할 위치 저장을 다시 확인해 주세요.')
  }
  // Refresh the home after completion, without remounting the next activity mid-play.
  if (activityIndex === course.activities.length && !kidsRewardsEnabled()) {
    revalidatePath('/kids', 'page')
    revalidatePath(PLAY_APP_PATH, 'page')
  }
}

/** 그 아이의 이전 활동 영수증 재료(unseen 판정용). 못 읽으면 null — unseen 을 거짓으로 둔다. */
async function priorMaterial(db: unknown, guardianId: string, childId: string, courses: readonly KidsCourse[], history: readonly KidsCourse[]): Promise<Set<string> | null> {
  try {
    const client = db as SupabaseClient | undefined
    if (!client) return null
    const rows: PriorReceiptRow[] = []
    // Compare every page with the exact count: a server may cap pages below
    // 1,000, or another request may add a receipt while pages are being read.
    let expected: number | null = null
    while (rows.length < 10000) {
      const from = rows.length
      const result = await client.from('play_activity_receipts').select(PRIOR_RECEIPT_COLUMNS, { count: 'exact' }).eq('child_id', childId).eq('guardian_id', guardianId)
        .order('created_at', { ascending: false }).order('course_id', { ascending: false }).order('revision', { ascending: false }).order('activity_id', { ascending: false }).range(from, from + 999)
      if (result.error || !Array.isArray(result.data) || result.count === null || !Number.isSafeInteger(result.count) || result.count < 0 || result.count >= 10000) return null
      if (expected !== null && expected !== result.count) return null
      expected = result.count
      rows.push(...result.data as PriorReceiptRow[])
      if (rows.length > expected) return null
      if (rows.length === expected) return seenMaterialIfComplete(rows, [...courses, ...history])
      if (result.data.length === 0) return null
    }
    return null
  } catch { return null }
}

export async function submitKidsUnitQuiz(childId: string, unitId: string, revision: string, attemptNo: number, answers: QuizAnswer[]): Promise<KidsCurriculumState> {
  if (!kidsCurriculumEnabled()) throw new Error(CURRICULUM_ERROR)
  const context = await kidsCurriculumContext(childId)
  const authored = context.catalog ? catalogQuiz(context.catalog, unitId, revision) : KIDS_UNIT_QUIZZES.find(quiz => quiz.unitId === unitId)
  const unitIndex = (context.catalog?.units ?? KIDS_UNITS).findIndex(unit => unit.id === unitId)
  if (!authored || authored.revision !== revision || unitIndex < 0 || !Number.isInteger(attemptNo) || attemptNo < 1) throw new Error(CURRICULUM_ERROR)
  const grade = gradeKidsQuiz(authored.questions, answers)
  const replay = context.quizzes.find(row => row.unit_id === unitId && row.attempt_no === attemptNo)
  if (replay) {
    if (replay.revision !== revision || replay.answers.some((answer, index) => answer.questionId !== grade.answers[index].questionId || answer.choiceWord !== grade.answers[index].choiceWord)) throw new Error('이미 저장한 첫 응답은 바꿀 수 없어요.')
    return context.state
  }
  if (context.state.status !== 'quiz' || context.state.unitId !== unitId || context.state.quizAttemptNo !== attemptNo) throw new Error(CURRICULUM_ERROR)
  const service = createAdminClient() as unknown as SupabaseClient
  const { error } = await service.rpc(playBundlesEnabled() ? 'play_curriculum_write' : 'kids_curriculum_write', { p_guardian: context.guardianId, p_child: childId, p_operation: 'quiz', p_ordinal: unitIndex * 5 + 4, p_revision: revision, p_attempt_no: attemptNo, p_answers: grade.answers, p_score: grade.score })
  if (error) throw new Error('응답을 저장하지 못했어요. 같은 응답으로 다시 확인해 주세요.')
  const actual = await kidsCurriculumContext(childId)
  const saved = actual.quizzes.find(row => row.unit_id === unitId && row.attempt_no === attemptNo)
  if (actual.guardianId !== context.guardianId || !saved || saved.revision !== revision || saved.score !== grade.score || saved.answers.some((answer, index) => answer.questionId !== grade.answers[index].questionId || answer.choiceWord !== grade.answers[index].choiceWord)) throw new Error('응답 저장을 다시 확인해 주세요.')
  return actual.state
}

export async function submitKidsQuizSupportStep(childId: string, unitId: string, attemptId: string, questionId: string, choiceWord: string): Promise<{ correct: boolean; state: KidsCurriculumState }> {
  if (!kidsCurriculumEnabled()) throw new Error(CURRICULUM_ERROR)
  const context = await kidsCurriculumContext(childId)
  const receipt = context.quizzes.find(row => row.id === attemptId && row.unit_id === unitId)
  if (!receipt || receipt.score >= 4 || context.state.unitId !== unitId || !['support','quiz'].includes(context.state.status) || context.state.lastQuiz?.attemptId !== attemptId) throw new Error(CURRICULUM_ERROR)
  const authored = context.catalog ? catalogQuiz(context.catalog, unitId, receipt.revision) : KIDS_UNIT_QUIZZES.find(quiz => quiz.unitId === unitId && quiz.revision === receipt.revision)
  const index = authored?.questions.findIndex(question => question.id === questionId) ?? -1
  const question = authored?.questions[index]
  if (!question || !judgeQuizResponse(question, choiceWord).valid || index > receipt.support_answers.length) throw new Error(CURRICULUM_ERROR)
  const replay = receipt.support_answers[index]
  if (replay) {
    if (replay.choiceWord !== choiceWord) throw new Error(CURRICULUM_ERROR)
    return { correct: true, state: context.state }
  }
  if (!judgeQuizResponse(question, choiceWord).correct) return { correct: false, state: context.state }
  const service = createAdminClient() as unknown as SupabaseClient
  const { error } = await service.rpc(playBundlesEnabled() ? 'play_curriculum_write' : 'kids_curriculum_write', { p_guardian: context.guardianId, p_child: childId, p_operation: 'support', p_ordinal: (context.catalog?.units ?? KIDS_UNITS).findIndex(unit => unit.id === unitId) * 5 + 4, p_revision: receipt.revision, p_attempt_no: receipt.attempt_no, p_activity_index: index + 1, p_answers: { questionId, choiceWord } })
  if (error) throw new Error('함께 연습한 기록을 저장하지 못했어요.')
  const actual = await kidsCurriculumContext(childId)
  const saved = actual.quizzes.find(row => row.id === attemptId)?.support_answers[index]
  if (actual.guardianId !== context.guardianId || saved?.questionId !== questionId || saved.choiceWord !== choiceWord) throw new Error('함께 연습한 기록을 다시 확인해 주세요.')
  return { correct: true, state: actual.state }
}
