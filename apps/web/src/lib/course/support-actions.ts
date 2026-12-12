// apps/web/src/lib/course/support-actions.ts
'use server'

import type { SupabaseClient } from '@supabase/supabase-js'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { isSyntheticAccount } from '@/lib/knowledge/practice'
import { parseCourse, type CourseOutcome } from './model'
import { getSupportLesson } from './support-lessons'
import type { SupportAnswer, SupportLoadResult, SupportStage, SupportSubmitResult } from './support-model'
import {
  SUPPORT_FAILED, SUPPORT_STAGES, SUPPORT_TASKS, bindSupportContent, canonicalSupport, gradeSupportAnswer,
  playableSupportItem, projectSupport, supportIdentity, supportReceipts, supportResponse,
  type SupportAttemptRow, type SupportBinding, type SupportItem, type SupportArticle,
} from './support-server'

const CHANGED = '계정이나 유닛 내용이 바뀌었어요. 화면을 다시 열어 주세요.'
const fail = (): never => { throw new Error(SUPPORT_FAILED) }
const errorText = (error: unknown) => error instanceof Error && error.message === CHANGED ? CHANGED : SUPPORT_FAILED

/** Cookie authentication and course RPC gates precede every privileged content read/write. */
async function loadContext(owner: string, courseId: string, unitId: string) {
  const client = await createClient() as unknown as SupabaseClient
  const auth = await client.auth.getUser()
  if (auth.error || !auth.data.user || auth.data.user.id !== owner) throw new Error(CHANGED)
  const user = auth.data.user
  const snapshot = await client.rpc('course_snapshot')
  const data = snapshot.data
  if (snapshot.error || !data || !Array.isArray(data.courses) || !Array.isArray(data.items) || !Array.isArray(data.outcomes) ||
      data.enrollment?.course_id !== courseId || data.enrollment?.active !== true) return fail()
  const course = data.courses.map(parseCourse).find((c: ReturnType<typeof parseCourse>) => c?.id === courseId)
  const unit = course?.units.find((u: { id: string }) => u.id === unitId)
  const lesson = getSupportLesson(courseId, unitId)
  if (!course || !unit || !lesson) return fail()
  const requiredIds = new Set<string>(course.units.flatMap((u: { steps: { itemIds: string[] }[] }) => u.steps.flatMap(s => s.itemIds)))
  const present = new Set<string>()
  for (const item of data.items as SupportItem[]) if (requiredIds.has(item.id)) present.add(playableSupportItem(item).id)
  if ([...requiredIds].some(id => !present.has(id))) return fail()
  const last = unit.steps.at(-1)
  if (!last || last.materialId !== lesson.sourceArticleId || !last.itemIds.includes(lesson.checkItemId)) return fail()
  const outcomes = (data.outcomes as CourseOutcome[]).filter(o => o.course_id === courseId && o.unit_id === unitId && o.step_id === last.id)
  if (outcomes.length > 1) return fail()
  const evidence = outcomes[0]?.evidence
  if (evidence !== undefined && !Array.isArray(evidence)) return fail()
  const references = (evidence ?? []).filter(e => e.itemId === lesson.checkItemId)
  if (!references.length) return { state: 'waiting' as const }
  if (references.length !== 1 || typeof references[0].recordId !== 'string') return fail()
  // Never select a parent using a client-provided record ID.
  const parent = await client.from('csat_item_attempts').select('id,user_id,dcp_item_id,text_id,is_correct')
    .eq('id', references[0].recordId).eq('user_id', owner).eq('dcp_item_id', lesson.checkItemId).eq('text_id', lesson.sourceArticleId).maybeSingle()
  if (parent.error || !parent.data || String(parent.data.id) !== references[0].recordId || parent.data.user_id !== owner || parent.data.dcp_item_id !== lesson.checkItemId ||
      parent.data.text_id !== lesson.sourceArticleId || typeof parent.data.is_correct !== 'boolean') return fail()
  if (parent.data.is_correct) return { state: 'correct' as const }

  // Existing learner service-writer pattern: server auth + active enrollment + owned wrong receipt.
  // This grants no new permissions and never creates csat_item_attempts for assisted followups.
  const service = createAdminClient() as unknown as SupabaseClient
  const [items, articles, volume, sourceGate, targetGate] = await Promise.all([
    service.from('csat_dcp_items').select('id,ref_id,kind,type,v_level,paragraph_idx,payload,answer_key').in('id', [lesson.checkItemId, lesson.transfer.itemId]),
    service.from('library_articles').select('id,title,content,status,display_only').in('id', [lesson.sourceArticleId, lesson.transfer.articleId]),
    service.from('textbook_volume_renders').select('band').eq('series', course.series).eq('step', course.volume_step).eq('status', 'published').maybeSingle(),
    service.rpc('csat_source_is_eligible', { p_article_id: lesson.sourceArticleId }),
    service.rpc('csat_source_is_eligible', { p_article_id: lesson.transfer.articleId }),
  ])
  const band = volume.data?.band
  if (items.error || articles.error || volume.error || sourceGate.error || targetGate.error || sourceGate.data !== true || targetGate.data !== true ||
      !Array.isArray(items.data) || items.data.length !== 2 || !Array.isArray(articles.data) || articles.data.length !== 2 || typeof band !== 'number' || !Number.isInteger(band)) return fail()
  const check = items.data.find(i => i.id === lesson.checkItemId) as SupportItem | undefined
  const transfer = items.data.find(i => i.id === lesson.transfer.itemId) as SupportItem | undefined
  const source = articles.data.find(a => a.id === lesson.sourceArticleId) as SupportArticle | undefined
  const target = articles.data.find(a => a.id === lesson.transfer.articleId) as SupportArticle | undefined
  if (!check || !transfer || !source || !target) return fail()
  const binding = bindSupportContent({ userId: owner, synthetic: isSyntheticAccount(user), parentRecordId: String(parent.data.id),
    course, lesson, band, check, transfer, source, target })
  const rows = await client.from('learning_task_attempts')
    .select('id,user_id,task_key,activity,phase,help_level,item_ref,content_hash,response,client_mutation_id,synthetic')
    .eq('user_id', owner).in('task_key', SUPPORT_TASKS)
    .contains('response', { courseId, unitId, parentRecordId: binding.parentRecordId }).limit(6)
  if (rows.error || !Array.isArray(rows.data)) return fail()
  const receipts = supportReceipts(binding, rows.data as SupportAttemptRow[])
  return { state: 'ready' as const, client, service, binding, receipts, support: projectSupport(binding, receipts) }
}

export async function getCourseSupport(owner: string, courseId: string, unitId: string): Promise<SupportLoadResult> {
  try {
    const context = await loadContext(owner, courseId, unitId)
    return { ok: true, support: context.state === 'ready' ? context.support : { state: context.state } }
  } catch (error) { return { ok: false, error: errorText(error) } }
}

function confirmedResult(binding: SupportBinding, context: Extract<Awaited<ReturnType<typeof loadContext>>, { state: 'ready' }>, stage: SupportStage, answer: SupportAnswer): SupportSubmitResult {
  const receipt = context.receipts.find(r => r.stage === stage)
  if (!receipt || canonicalSupport(receipt.answer) !== canonicalSupport(answer)) return { ok: false, error: SUPPORT_FAILED }
  const grade = gradeSupportAnswer(binding, stage, receipt.answer)
  return { ok: true, support: context.support, feedback: { correct: grade.correct, explanation: grade.explanation, recordId: receipt.recordId, answerKey: grade.answerKey } }
}

export async function submitCourseSupport(owner: string, courseId: string, unitId: string, parentRecordId: string, contentHash: string, stage: SupportStage, answer: SupportAnswer): Promise<SupportSubmitResult> {
  let writeAttempted = false
  try {
    if (!SUPPORT_STAGES.includes(stage)) return { ok: false, error: SUPPORT_FAILED }
    const context = await loadContext(owner, courseId, unitId)
    if (context.state !== 'ready' || context.binding.parentRecordId !== parentRecordId || context.binding.contentHash !== contentHash) throw new Error(CHANGED)
    const { binding } = context
    const grade = gradeSupportAnswer(binding, stage, answer)
    if (context.receipts.some(r => r.stage === stage)) return confirmedResult(binding, context, stage, grade.answer)
    if (context.support.stage !== stage) return { ok: false, error: SUPPORT_FAILED }
    // Recheck ownership, withdrawal, source eligibility and current keys just before the write.
    const latest = await loadContext(owner, courseId, unitId)
    if (latest.state !== 'ready' || latest.binding.parentRecordId !== parentRecordId || latest.binding.contentHash !== contentHash ||
        latest.binding.synthetic !== binding.synthetic) throw new Error(CHANGED)
    if (latest.receipts.some(r => r.stage === stage)) return confirmedResult(latest.binding, latest, stage, grade.answer)
    if (latest.support.stage !== stage) throw new Error(CHANGED)
    const identity = supportIdentity(binding, stage)
    writeAttempted = true
    // Clock is read at this boundary only; receipt replay below never manufactures a new timestamp.
    await context.service.rpc('learning_attempt_submit', {
      p_user: owner, p_mutation: identity.mutation, p_reveal_mutation: identity.reveal, p_client_session_id: identity.session,
      p_activity: 'practice', p_phase: identity.phase, p_item_ref: identity.itemRef, p_help_level: 'hint',
      p_answered_at: new Date().toISOString(), p_synthetic: binding.synthetic, p_task_key: identity.task,
      p_application_id: null, p_content_hash: contentHash, p_response: supportResponse(binding, stage, grade.answer),
      p_is_correct: grade.correct, p_sec: 0,
    })
    // Even timeout/conflict is resolved only by an actual same-response receipt. Concurrent retries
    // may have different clock instants; never regrade into a new mutation or trust an RPC ack alone.
    const actual = await loadContext(owner, courseId, unitId)
    if (actual.state !== 'ready' || actual.binding.parentRecordId !== parentRecordId || actual.binding.contentHash !== contentHash) throw new Error(CHANGED)
    const confirmed = confirmedResult(actual.binding, actual, stage, grade.answer)
    return confirmed.ok ? confirmed : { ...confirmed, outcomeUnknown: true }
  } catch (error) {
    return { ok: false, error: errorText(error), ...(writeAttempted ? { outcomeUnknown: true as const } : {}) }
  }
}
