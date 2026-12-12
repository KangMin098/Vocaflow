// apps/web/src/app/kids/_data/learning-schedule-actions.ts
'use server'
import type { SupabaseClient } from '@supabase/supabase-js'
import { headers } from 'next/headers'
import { createAdminClient } from '@/lib/supabase/admin'
import { playRequest } from '@/lib/play-api/context'
import { playLearningScheduleContext } from './learning-schedule-server'
import { LEARNING_SCHEDULE_ERROR, parsePlayLearningSchedule, type PlayLearningSchedule, type PlayLearningScheduleState } from './learning-schedule'

export async function savePlayLearningSchedule(childId: string, input: PlayLearningSchedule): Promise<PlayLearningScheduleState> {
  // Next Server Actions enforce Origin/Host themselves. Retain the same explicit
  // Origin/Host check as the existing same-origin usage POST before privileged access.
  const incoming = await headers(), origin = incoming.get('origin'), host = incoming.get('x-forwarded-host') ?? incoming.get('host')
  let sameOrigin = false
  try { const parsed = new URL(origin ?? ''); sameOrigin = ['http:', 'https:'].includes(parsed.protocol) && parsed.host === host } catch { /* Fail closed on missing/malformed Origin. */ }
  // 패드 앱 요청은 Bearer 전용(쿠키 없음)이라 교차 사이트 위조가 불가능하다 — 출처 검사는 웹 쿠키 경로에만.
  if (!sameOrigin && !playRequest()) throw new Error(LEARNING_SCHEDULE_ERROR)
  const schedule = parsePlayLearningSchedule(input)
  const { guardianId } = await playLearningScheduleContext(childId)
  const db = createAdminClient() as unknown as SupabaseClient
  const result = await db.rpc('play_learning_schedule_write', { p_guardian: guardianId, p_child: childId, p_days: schedule.days, p_start_minute: schedule.startMinute, p_end_minute: schedule.endMinute })
  if (result.error) throw new Error(LEARNING_SCHEDULE_ERROR)
  const actual = await playLearningScheduleContext(childId)
  if (!actual.configured || actual.guardianId !== guardianId || actual.schedule.startMinute !== schedule.startMinute || actual.schedule.endMinute !== schedule.endMinute || actual.schedule.days.join(',') !== schedule.days.join(',')) throw new Error(LEARNING_SCHEDULE_ERROR)
  return { available: true, schedule: actual.schedule, reason: 'ready' }
}
