// apps/web/src/components/course/CourseToday.tsx
import { getCourseSnapshot } from '@/lib/course/actions'
import { fetchStudyPlanSnapshot } from '@/lib/learner/plan-actions'
import { courseTodayPriority } from '@/lib/course/model'
import { CourseTodayClient } from './CourseTodayClient'

export async function CourseToday() {
  const [snapshot, plan] = await Promise.all([getCourseSnapshot(), fetchStudyPlanSnapshot()])
  if (!snapshot.viewerId) return null
  const priority = courseTodayPriority(plan.items.map(item => item.weekdays), new Date(), !plan.failed && plan.viewerId === snapshot.viewerId)
  return <CourseTodayClient snapshot={snapshot} priority={priority} />
}
