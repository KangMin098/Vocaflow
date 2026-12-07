// apps/web/src/app/kids/page.tsx
import { KidsHome } from '@/components/kids/KidsApp'
import { loadKidsCourse } from './_data/load-course'
import { loadKidsAccount } from './_data/profiles'
import { createKidsProfile, loadKidsProgress, selectKidsProfile } from './actions'

export default async function KidsPage() {
  const [availability, account] = await Promise.all([loadKidsCourse(), loadKidsAccount()])
  const course = availability.course
  const initialProgress = course && account.selectedId
    ? await loadKidsProgress(account.selectedId, course.id, course.revision)
    : undefined

  return <KidsHome
    availability={availability}
    profiles={account.profiles}
    onCreateProfile={account.signedIn ? createKidsProfile : undefined}
    onSelectProfile={account.signedIn ? selectKidsProfile : undefined}
    initialProgress={initialProgress}
    selectedProfileId={account.selectedId}
  />
}
