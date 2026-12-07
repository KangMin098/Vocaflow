// apps/web/src/app/kids/complete/page.tsx
import { KidsComplete, KidsCompletionRoute } from '@/components/kids/KidsApp'
import { loadKidsCourse } from '../_data/load-course'
import { loadKidsAccount } from '../_data/profiles'
import { loadKidsProgress } from '../actions'

export default async function KidsCompletePage() {
  const { course } = await loadKidsCourse()
  if (!course) return <KidsCompletionRoute course={null} />
  const account = await loadKidsAccount()
  if (account.selectedId && await loadKidsProgress(account.selectedId, course.id, course.revision) === course.activities.length) return <KidsComplete course={course} />
  return <KidsCompletionRoute course={null} />
}
