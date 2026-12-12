// apps/web/src/lib/course/guardian-progress.ts
import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { parseCourse, type CourseEnrollment, type CourseOutcome } from './model'
import { playableSupportItem, type SupportItem } from './support-server'
import { projectCourseProgress, unavailableCourseProgress, type CourseProgressSnapshot } from './progress'

/** Every call authenticates the guardian and rechecks the live link before privileged reads. */
export async function getGuardianCourseProgress(childId: string): Promise<CourseProgressSnapshot> {
  let viewerId: string | null = null
  try {
    const client = await createClient() as unknown as SupabaseClient
    const auth = await client.auth.getUser()
    if (auth.error || !auth.data.user) return unavailableCourseProgress()
    viewerId = auth.data.user.id
    if (viewerId === childId) return unavailableCourseProgress(viewerId)
    const link = await client.from('guardian_links').select('child_user_id')
      .eq('guardian_user_id', viewerId).eq('child_user_id', childId).eq('status', 'active').maybeSingle()
    if (link.error || link.data?.child_user_id !== childId) return unavailableCourseProgress(viewerId)
    const admin = createAdminClient() as unknown as SupabaseClient
    const enrollment = await admin.from('user_course_enrollments').select('course_id,budget_minutes,active').eq('user_id', childId).eq('active', true).maybeSingle()
    if (enrollment.error) return unavailableCourseProgress(viewerId)
    if (!enrollment.data) return projectCourseProgress({ available: true, viewerId, courses: [], enrollment: null, outcomes: [] })
    const id = enrollment.data.course_id
    const [definition, gate, outcomes, profile] = await Promise.all([
      admin.from('course_definitions').select('id,series,volume_step,title,units').eq('id', id).eq('published', true).maybeSingle(),
      admin.rpc('course_is_available', { p_course: id }),
      admin.from('course_activity_outcomes').select('attempt_id,course_id,unit_id,step_id,activity,status,elapsed_ms,resume,evidence,revision,updated_at').eq('user_id', childId).eq('course_id', id),
      admin.from('user_profiles').select('status').eq('user_id', childId).maybeSingle(),
    ])
    const course = parseCourse(definition.data)
    if (definition.error || gate.error || gate.data !== true || outcomes.error || !Array.isArray(outcomes.data) || profile.error || profile.data?.status !== 'active' || !course) return unavailableCourseProgress(viewerId)
    const itemIds = [...new Set(course.units.flatMap(unit => unit.steps.flatMap(step => step.itemIds)))]
    for (let offset = 0; offset < itemIds.length; offset += 100) {
      const batch = itemIds.slice(offset, offset + 100)
      const items = await admin.from('csat_dcp_items').select('id,type,payload').in('id', batch)
      if (items.error || !Array.isArray(items.data) || items.data.length !== batch.length) return unavailableCourseProgress(viewerId)
      if (new Set(items.data.map(item => item.id)).size !== batch.length || items.data.some(item => !batch.includes(item.id))) return unavailableCourseProgress(viewerId)
      for (const item of items.data) playableSupportItem(item as SupportItem)
    }
    // This surface needs navigation only. Never label missing independent/assisted reads as zero.
    const result = projectCourseProgress({ available: true, viewerId, courses: [course], enrollment: enrollment.data as CourseEnrollment, outcomes: outcomes.data as CourseOutcome[] })
    // Guardian summaries expose no response references or item IDs to the browser.
    if (result.course) for (const unit of result.course.units) {
      unit.check = { state: 'unavailable', correct: 0, total: unit.check.total, receipts: [], support: { state: 'unavailable', causes: [], transferCorrect: null } }
    }
    result.evidenceAvailable = false
    result.catalog = []
    return result
  } catch { return unavailableCourseProgress(viewerId) }
}
