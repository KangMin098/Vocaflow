// apps/web/src/app/kids/_data/missions.ts
import { kstDate, type CurriculumProgress } from './curriculum'

export type PlayMission = { available: false } | {
  available: true
  from: string
  to: string
  asOf: string
  todayComplete: boolean
  completedDays: string[]
  targetDays: 5
}

/** A course-completion habit, never mastery, streak debt, or an additional reward. */
export function projectPlayMission(progress: readonly CurriculumProgress[], now: Date): PlayMission {
  const asOf = now.getTime()
  if (!Number.isFinite(asOf)) return { available: false }
  const today = kstDate(now)
  const dayStart = Date.parse(`${today}T00:00:00+09:00`)
  const weekday = new Date(dayStart + 9 * 3600000).getUTCDay()
  const monday = dayStart - ((weekday + 6) % 7) * 86400000
  const from = kstDate(new Date(monday)), to = kstDate(new Date(monday + 6 * 86400000))
  const days = new Set<string>()
  for (const row of progress) {
    if (row.completed_at === null) continue
    const completedAt = Date.parse(row.completed_at)
    if (!row.course_id || !row.revision || !Number.isFinite(completedAt)) return { available: false }
    if (completedAt < monday || completedAt > asOf) continue
    days.add(kstDate(new Date(completedAt)))
  }
  const completedDays = [...days].sort()
  return { available: true, from, to, asOf: now.toISOString(), todayComplete: days.has(today), completedDays, targetDays: 5 }
}
