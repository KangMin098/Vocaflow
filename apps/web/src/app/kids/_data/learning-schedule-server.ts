// apps/web/src/app/kids/_data/learning-schedule-server.ts
import 'server-only'
import { guardianClient, ownedChild } from './profiles'
import { defaultPlayLearningSchedule, LEARNING_SCHEDULE_ERROR, parsePlayLearningSchedule, unavailablePlayLearningSchedule, type PlayLearningScheduleState } from './learning-schedule'

export async function playLearningScheduleContext(childId: string) {
  const { db, guardianId } = await guardianClient()
  await ownedChild(db, guardianId, childId)
  const { data, error } = await db.from('kids_guardian_settings').select('child_id,guardian_id,learning_days,learning_start_minute,learning_end_minute').eq('child_id', childId).eq('guardian_id', guardianId).maybeSingle()
  if (error || (data && (data.child_id !== childId || data.guardian_id !== guardianId))) throw new Error(LEARNING_SCHEDULE_ERROR)
  // A missing row is distinct from missing columns: PostgreSQL rejects the select when
  // the approved migration is not installed, even if the child has no settings yet.
  const schedule = data ? parsePlayLearningSchedule({ days: data.learning_days, startMinute: data.learning_start_minute, endMinute: data.learning_end_minute }) : defaultPlayLearningSchedule()
  return { guardianId, schedule, configured: data !== null }
}
export async function loadPlayLearningSchedule(childId: string): Promise<PlayLearningScheduleState> {
  try { const { schedule } = await playLearningScheduleContext(childId); return { available: true, schedule, reason: 'ready' } }
  catch { return unavailablePlayLearningSchedule() }
}
