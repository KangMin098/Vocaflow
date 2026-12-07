// apps/web/src/app/kids/complete/page.tsx
import { KidsComplete, KidsCompletionRoute } from '@/components/kids/KidsApp'
import { loadKidsCourse } from '../_data/load-course'
import { loadKidsAccount } from '../_data/profiles'
import { loadKidsProgress } from '../actions'
import { kidsCurriculumEnabled, loadKidsCurriculum } from '../_data/curriculum-server'
import { kidsRewardsEnabled } from '../_data/rewards-server'
import { beginKidsBookRead, recordKidsBookPage } from '../_data/rewards-actions'

export default async function KidsCompletePage() {
  const account = await loadKidsAccount()
  if (!kidsCurriculumEnabled()) {
    const { course } = await loadKidsCourse('sun-moon-v0-01')
    return course && account.selectedId && await loadKidsProgress(account.selectedId, course.id, course.revision) === course.activities.length ? <KidsComplete course={course} /> : <KidsCompletionRoute course={null} />
  }
  const state = account.selectedId ? await loadKidsCurriculum(account.selectedId) : null
  const completedId = state?.completedCourseIds.at(-1)
  const { course } = completedId ? await loadKidsCourse(completedId) : { course: null }
  if (course) return <KidsComplete course={course} {...(kidsRewardsEnabled() && account.selectedId ? { onBookBegin: beginKidsBookRead.bind(null, account.selectedId, course.id, course.revision), onBookPage: recordKidsBookPage.bind(null, account.selectedId, course.id, course.revision) } : {})} />
  return <KidsCompletionRoute course={null} />
}
