// apps/web/src/lib/course/progress.ts
import { nextCoursePosition, type CourseActivity, type CourseDefinition, type CourseSnapshot } from './model'
import { supportCauses, type SupportCause, type UnitSupportState } from './support-model'

export interface CourseCheckReceipt { itemId: string; recordId: string; correct: boolean }
export interface CourseCheckEvidence extends CourseCheckReceipt { unitId: string }
export interface CourseSupportEvidence { unitId: string; available: boolean; support: UnitSupportState | null }
export interface CourseProgressStep { id: string; activity: CourseActivity; minutes: number; status: 'pending' | 'paused' | 'completed' | 'skipped'; isNext: boolean }
export interface CourseProgressCheck {
  state: 'unanswered' | 'recorded' | 'unavailable'
  correct: number
  total: number
  receipts: CourseCheckReceipt[]
  support: { state: 'none' | 'in_progress' | 'complete' | 'unavailable'; causes: SupportCause[]; transferCorrect: boolean | null }
}
export interface CourseProgressUnit {
  id: string; goal: string; wordTags: string[]; structureTags: string[]
  totalSteps: number; completedSteps: number; skippedSteps: number
  status: 'pending' | 'in_progress' | 'completed' | 'skipped'
  steps: CourseProgressStep[]; check: CourseProgressCheck
}
export interface CourseCauseEvidence { unitId: string; parentRecordId: string; recordId: string }
export interface CourseProgressCause { cause: SupportCause; count: number; repeated: boolean; unitIds: string[]; evidence: CourseCauseEvidence[] }
export interface CourseProgress {
  id: string; title: string; series: string; volumeStep: number
  totalSteps: number; completedSteps: number; skippedSteps: number; completionPercent: number
  totalUnits: number; completedUnits: number
  next: { unitId: string; stepId: string; activity: CourseActivity } | null
  units: CourseProgressUnit[]; causes: CourseProgressCause[]
}
export interface CourseProgressSnapshot {
  available: boolean; viewerId: string | null; catalog: CourseDefinition[]
  course: CourseProgress | null; evidenceAvailable: boolean
}

export function unavailableCourseProgress(viewerId: string | null = null): CourseProgressSnapshot {
  return { available: false, viewerId, catalog: [], course: null, evidenceAvailable: false }
}

/** Navigation completion is not mastery. Skips never count as completed steps or units. */
export function projectCourseProgress(snapshot: CourseSnapshot, checks: readonly CourseCheckEvidence[] = [], supports: readonly CourseSupportEvidence[] = [], unavailableUnitIds: readonly string[] = []): CourseProgressSnapshot {
  if (!snapshot.available) return unavailableCourseProgress(snapshot.viewerId)
  const enrollment = snapshot.enrollment
  if (!enrollment?.active) return { available: true, viewerId: snapshot.viewerId, catalog: snapshot.courses, course: null, evidenceAvailable: true }
  const course = snapshot.courses.find(row => row.id === enrollment.course_id)
  if (!course) return unavailableCourseProgress(snapshot.viewerId)
  const seen = new Set<string>()
  for (const row of snapshot.outcomes) {
    const unit = course.units.find(unit => unit.id === row.unit_id), step = unit?.steps.find(step => step.id === row.step_id)
    const identity = `${row.unit_id}:${row.step_id}`
    if (row.course_id !== course.id || !step || row.activity !== step.activity || seen.has(identity) || !['paused', 'completed', 'skipped'].includes(row.status) || !Array.isArray(row.evidence)) throw new Error('Invalid course progress receipt')
    seen.add(identity)
    const itemIds = new Set<string>(), recordIds = new Set<string>()
    for (const evidence of row.evidence) {
      if (!step.itemIds.includes(evidence.itemId) || typeof evidence.recordId !== 'string' || !evidence.recordId || itemIds.has(evidence.itemId) || recordIds.has(evidence.recordId)) throw new Error('Invalid course evidence reference')
      itemIds.add(evidence.itemId); recordIds.add(evidence.recordId)
    }
  }
  const next = nextCoursePosition(course, snapshot.outcomes)
  const causeEvidence: Record<SupportCause, CourseCauseEvidence[]> = { vocabulary: [], structure: [] }
  const units: CourseProgressUnit[] = course.units.map(unit => {
    const steps = unit.steps.map(step => ({ id: step.id, activity: step.activity, minutes: step.minutes,
      status: snapshot.outcomes.find(row => row.unit_id === unit.id && row.step_id === step.id)?.status ?? 'pending' as const,
      isNext: next?.unit.id === unit.id && next.step.id === step.id }))
    const completedSteps = steps.filter(step => step.status === 'completed').length, skippedSteps = steps.filter(step => step.status === 'skipped').length
    const last = unit.steps.at(-1)!
    const references = snapshot.outcomes.find(row => row.unit_id === unit.id && row.step_id === last.id)?.evidence ?? []
    const receipts = checks.filter(row => row.unitId === unit.id)
    if (new Set(receipts.map(row => row.recordId)).size !== receipts.length || receipts.some(row => typeof row.correct !== 'boolean' || !references.some(ref => ref.itemId === row.itemId && ref.recordId === row.recordId))) throw new Error('Unbound unit check receipt')
    const evidenceUnavailable = unavailableUnitIds.includes(unit.id) || references.some(ref => !receipts.some(row => row.recordId === ref.recordId && row.itemId === ref.itemId))
    const supportRows = supports.filter(row => row.unitId === unit.id)
    if (supportRows.length > 1) throw new Error('Duplicate unit support projection')
    const loadedSupport = supportRows[0]
    const support: CourseProgressCheck['support'] = { state: loadedSupport?.available === false ? 'unavailable' : 'none', causes: [], transferCorrect: null }
    if (loadedSupport?.available && loadedSupport.support?.state === 'ready') {
      const ready = loadedSupport.support
      if (ready.courseId !== course.id || ready.unitId !== unit.id || !receipts.some(receipt => receipt.recordId === ready.parentRecordId && !receipt.correct)) throw new Error('Unbound support parent')
      support.causes = supportCauses(ready.receipts)
      support.state = ready.stage === 'complete' ? 'complete' : 'in_progress'
      support.transferCorrect = ready.receipts.find(row => row.stage === 'transfer')?.correct ?? null
      for (const cause of support.causes) {
        const probe = ready.receipts.find(receipt => receipt.stage === cause && !receipt.correct)!
        causeEvidence[cause].push({ unitId: unit.id, parentRecordId: ready.parentRecordId, recordId: probe.recordId })
      }
    }
    return { id: unit.id, goal: unit.goal, wordTags: unit.wordTags, structureTags: unit.structureTags, totalSteps: steps.length, completedSteps, skippedSteps,
      status: completedSteps === steps.length ? 'completed' : skippedSteps === steps.length ? 'skipped' : steps.some(step => step.status !== 'pending') ? 'in_progress' : 'pending', steps,
      check: { state: evidenceUnavailable ? 'unavailable' : receipts.length ? 'recorded' : 'unanswered', correct: receipts.filter(row => row.correct).length, total: last.itemIds.length,
        receipts: receipts.map(({ itemId, recordId, correct }) => ({ itemId, recordId, correct })), support } }
  })
  const totalSteps = units.reduce((sum, unit) => sum + unit.totalSteps, 0), completedSteps = units.reduce((sum, unit) => sum + unit.completedSteps, 0)
  const causes = (['vocabulary', 'structure'] as const).flatMap(cause => {
    const evidence = causeEvidence[cause], unitIds = [...new Set(evidence.map(row => row.unitId))]
    return evidence.length ? [{ cause, count: unitIds.length, repeated: unitIds.length >= 2, unitIds, evidence }] : []
  })
  return { available: true, viewerId: snapshot.viewerId, catalog: snapshot.courses,
    evidenceAvailable: units.every(unit => unit.check.state !== 'unavailable' && unit.check.support.state !== 'unavailable'),
    course: { id: course.id, title: course.title, series: course.series, volumeStep: course.volume_step, totalSteps, completedSteps,
      skippedSteps: units.reduce((sum, unit) => sum + unit.skippedSteps, 0), completionPercent: totalSteps ? Math.floor(completedSteps * 100 / totalSteps) : 0,
      totalUnits: units.length, completedUnits: units.filter(unit => unit.status === 'completed').length,
      next: next ? { unitId: next.unit.id, stepId: next.step.id, activity: next.step.activity } : null, units, causes } }
}
