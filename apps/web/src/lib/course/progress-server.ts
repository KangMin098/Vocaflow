// apps/web/src/lib/course/progress-server.ts
import 'server-only'
import type { SupabaseClient } from '@supabase/supabase-js'
import { createClient } from '@/lib/supabase/server'
import { getCourseSnapshot } from './actions'
import { getCourseSupport } from './support-actions'
import { getSupportLesson } from './support-lessons'
import { projectCourseProgress, unavailableCourseProgress, type CourseCheckEvidence, type CourseProgressSnapshot, type CourseSupportEvidence } from './progress'

/** Owner-only read. Historical inactive enrollments are not present in course_snapshot. */
export async function getCourseProgressSnapshot(): Promise<CourseProgressSnapshot> {
  const snapshot = await getCourseSnapshot()
  try {
    // Validate all outcome/reference shapes before using any identifier in a query.
    const navigation = projectCourseProgress(snapshot)
    if (!navigation.available || !navigation.course || !snapshot.viewerId) return navigation
    const client = await createClient() as unknown as SupabaseClient
    const auth = await client.auth.getUser()
    if (auth.error || auth.data.user?.id !== snapshot.viewerId) return unavailableCourseProgress(snapshot.viewerId)
    const owner = snapshot.viewerId, course = snapshot.courses.find(row => row.id === navigation.course!.id)!
    const references = course.units.flatMap(unit => {
      const step = unit.steps.at(-1)!
      return (snapshot.outcomes.find(row => row.unit_id === unit.id && row.step_id === step.id)?.evidence ?? []).map(ref => ({ ...ref, unitId: unit.id, materialId: step.materialId }))
    })
    const checks: CourseCheckEvidence[] = [], unavailable = new Set<string>()
    const ids = [...new Set(references.map(ref => ref.recordId))]
    // Small chunks avoid the API row cap; a missing receipt is unavailable, never an incorrect answer.
    for (let start = 0; start < ids.length; start += 100) {
      const batch = ids.slice(start, start + 100)
      const rows = await client.from('csat_item_attempts').select('id,user_id,dcp_item_id,text_id,is_correct').eq('user_id', owner).in('id', batch)
      for (const ref of references.filter(ref => batch.includes(ref.recordId))) {
        const matches = Array.isArray(rows.data) ? rows.data.filter(row => String(row.id) === ref.recordId) : []
        const row = matches[0]
        if (rows.error || matches.length !== 1 || row.user_id !== owner || row.dcp_item_id !== ref.itemId || row.text_id !== ref.materialId || typeof row.is_correct !== 'boolean') unavailable.add(ref.unitId)
        else checks.push({ unitId: ref.unitId, itemId: ref.itemId, recordId: ref.recordId, correct: row.is_correct })
      }
    }
    const supports: CourseSupportEvidence[] = await Promise.all(course.units.map(async unit => {
      if (unavailable.has(unit.id)) return { unitId: unit.id, available: false, support: null }
      if (!getSupportLesson(course.id, unit.id) || !checks.some(row => row.unitId === unit.id && !row.correct)) return { unitId: unit.id, available: true, support: null }
      const loaded = await getCourseSupport(owner, course.id, unit.id)
      return loaded.ok ? { unitId: unit.id, available: true, support: loaded.support } : { unitId: unit.id, available: false, support: null }
    }))
    return projectCourseProgress(snapshot, checks, supports, [...unavailable])
  } catch { return unavailableCourseProgress(snapshot.viewerId) }
}
