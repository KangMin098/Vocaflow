// apps/web/src/lib/course/actions.ts
'use server'

import type { SupabaseClient } from '@supabase/supabase-js'
import { cleanItemPayload, itemHygieneReject, isTooShortForPractice, itemWordSpec } from '@vocaflow/library-pipeline'
import { createClient } from '@/lib/supabase/server'
import { parseItem } from '@/lib/learner/dcp-parse'
import type { DcpGradeResult, DcpItem } from '@/lib/learner/dcp'
import { isCourseBudget, parseCourse, type CourseBudget, type CourseDefinition, type CourseOutcome, type CourseSnapshot } from './model'

const FAILED = '과정 기록을 확인하지 못했어요. 다시 열어 주세요.'
const CHANGED = '로그인 계정이 바뀌었어요. 화면을 다시 열어 주세요.'

async function context(expectedOwner?: string) {
  const raw = await createClient()
  const { data: { user }, error } = await raw.auth.getUser()
  if (error) throw new Error(FAILED)
  if (!user || (expectedOwner !== undefined && expectedOwner !== user.id)) throw new Error(CHANGED)
  return { client: raw as unknown as SupabaseClient, userId: user.id }
}

function actionError(error: unknown): string {
  return error instanceof Error && error.message === CHANGED ? CHANGED : FAILED
}

function playableItem(raw: unknown): DcpItem | null {
  try {
    if (!raw || typeof raw !== 'object') return null
    const row = raw as Record<string, unknown>
    const payload = row.payload as Record<string, unknown>
    if (itemHygieneReject({ payload, refTitle: null }) || isTooShortForPractice(itemWordSpec(String(row.type), null).min, payload)) return null
    return parseItem({ ...row, payload: cleanItemPayload(payload) })
  } catch { return null }
}

async function catalogSnapshot(client: SupabaseClient, viewerId: string): Promise<CourseSnapshot> {
  const { data, error } = await client.rpc('course_snapshot')
  if (error || !data || !Array.isArray(data.courses) || !Array.isArray(data.outcomes)) throw new Error(FAILED)
  const itemIds = new Set((Array.isArray(data.items) ? data.items : []).map(playableItem).filter((item: DcpItem | null): item is DcpItem => item !== null).map((item: DcpItem) => item.id))
  const courses = data.courses.map(parseCourse).filter((course: CourseDefinition | null): course is CourseDefinition =>
    course !== null && course.units.every((unit) => unit.steps.every((step) => step.itemIds.every((id) => itemIds.has(id)))))
  return { viewerId, available: true, courses, enrollment: data.enrollment, outcomes: data.outcomes }
}

export async function getCourseSnapshot(): Promise<CourseSnapshot> {
  let viewerId: string | null = null
  try {
    const { client, userId } = await context()
    viewerId = userId
    return await catalogSnapshot(client, viewerId)
  } catch {
    return { viewerId, available: false, courses: [], enrollment: null, outcomes: [] }
  }
}

export async function registerCourse(expectedOwner: string, courseId: string | null, budget: CourseBudget): Promise<{ ok: boolean; error?: string }> {
  try {
    if (!isCourseBudget(budget)) return { ok: false, error: '20·40·60분 중 골라 주세요.' }
    const { client, userId } = await context(expectedOwner)
    if (courseId !== null) {
      const snapshot = await catalogSnapshot(client, userId)
      if (!snapshot.courses.some((course) => course.id === courseId)) return { ok: false, error: FAILED }
    }
    const { error } = await client.rpc('course_register', { p_course: courseId, p_budget: budget })
    return error ? { ok: false, error: FAILED } : { ok: true }
  } catch (error) { return { ok: false, error: actionError(error) } }
}

export type CourseSessionResult = { ok: true; outcome: CourseOutcome; items: DcpItem[] } | { ok: false; error: string }
export async function openCourseStep(expectedOwner: string, courseId: string, unitId: string, stepId: string): Promise<CourseSessionResult> {
  try {
    const { client } = await context(expectedOwner)
    const { data, error } = await client.rpc('course_open_step', { p_course: courseId, p_unit: unitId, p_step: stepId })
    if (error || !data?.outcome || !Array.isArray(data.items)) return { ok: false, error: FAILED }
    // Never silently remove a question: its position is part of the persisted queue.
    const items = data.items.map(playableItem)
    if (!items.length || items.some((item: unknown) => item === null)) return { ok: false, error: '이 걸음의 문항을 준비하고 있어요. 다른 학습을 선택할 수 있어요.' }
    return { ok: true, outcome: data.outcome, items }
  } catch (error) { return { ok: false, error: actionError(error) } }
}

export async function gradeCourseItem(expectedOwner: string, attemptId: string, itemId: string, answer: Record<string, unknown>): Promise<DcpGradeResult> {
  try {
    const { client } = await context(expectedOwner)
    const { data, error } = await client.rpc('course_grade_item', { p_attempt: attemptId, p_item: itemId, p_answer: answer })
    if (error || typeof data?.correct !== 'boolean' || typeof data?.attempt_id !== 'string') return { ok: false, error: FAILED }
    return { ok: true, correct: data.correct, attemptId: data.attempt_id, answerKey: data.answer_key ?? null }
  } catch (error) { return { ok: false, error: actionError(error) } }
}

export async function saveCourseOutcome(expectedOwner: string, outcome: Pick<CourseOutcome, 'attempt_id' | 'revision' | 'status' | 'elapsed_ms' | 'resume'>): Promise<{ ok: true; outcome: CourseOutcome } | { ok: false; error: string }> {
  try {
    const { client } = await context(expectedOwner)
    const { data, error } = await client.rpc('course_save_outcome', {
      p_attempt: outcome.attempt_id, p_revision: outcome.revision, p_status: outcome.status,
      p_index: outcome.resume.index, p_elapsed: outcome.elapsed_ms,
    })
    if (error || !data?.attempt_id) return { ok: false, error: FAILED }
    return { ok: true, outcome: data }
  } catch (error) { return { ok: false, error: actionError(error) } }
}
