// apps/web/src/app/kids/course/page.tsx
import { KidsCoursePlayer, KidsHome } from '@/components/kids/KidsApp'
import { loadKidsCourse } from '../_data/load-course'
import { loadKidsAccount } from '../_data/profiles'
import { loadKidsProgress, saveKidsProgress } from '../actions'
import { redirect } from 'next/navigation'

export default async function KidsCoursePage() {
  const availability = await loadKidsCourse()
  if (!availability.course) return <KidsHome availability={availability} />
  const account = await loadKidsAccount()
  if (!account.selectedId) redirect('/kids')
  const course = availability.course
  const initialProgress = await loadKidsProgress(account.selectedId, course.id, course.revision)
  return <KidsCoursePlayer course={course} initialProgress={initialProgress} onProgress={saveKidsProgress.bind(null, account.selectedId, course.id, course.revision)} />
}
