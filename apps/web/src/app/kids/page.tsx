// apps/web/src/app/kids/page.tsx
import { KidsHome } from '@/components/kids/KidsApp'
import { loadKidsCourse } from './_data/load-course'
import { loadKidsAccount } from './_data/profiles'
import { createKidsProfile, loadKidsProgress, selectKidsProfile } from './actions'
import { kidsCurriculumEnabled, loadKidsCurriculum } from './_data/curriculum-server'

export default async function KidsPage() {
  const account = await loadKidsAccount()
  if (!kidsCurriculumEnabled()) {
    const availability = await loadKidsCourse('sun-moon-v0-01')
    const initialProgress = availability.course && account.selectedId ? await loadKidsProgress(account.selectedId, availability.course.id, availability.course.revision) : undefined
    return <KidsHome availability={availability} profiles={account.profiles} onCreateProfile={account.signedIn ? createKidsProfile : undefined} onSelectProfile={account.signedIn ? selectKidsProfile : undefined} initialProgress={initialProgress} selectedProfileId={account.selectedId} />
  }
  const curriculum = account.selectedId ? await loadKidsCurriculum(account.selectedId) : undefined
  const availability = curriculum?.status === 'unavailable' ? { course: null, reason: 'source_unavailable' as const } : await loadKidsCourse(curriculum?.courseId ?? undefined)

  return <KidsHome
    availability={availability}
    curriculum={curriculum}
    profiles={account.profiles}
    onCreateProfile={account.signedIn ? createKidsProfile : undefined}
    onSelectProfile={account.signedIn ? selectKidsProfile : undefined}
    initialProgress={curriculum?.activityIndex}
    selectedProfileId={account.selectedId}
  />
}
