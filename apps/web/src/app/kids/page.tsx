// apps/web/src/app/kids/page.tsx
import { KidsHome } from '@/components/kids/KidsApp'
import { loadKidsCourse } from './_data/load-course'
import { loadKidsAccount } from './_data/profiles'
import { createKidsProfile, loadKidsProgress, selectKidsProfile } from './actions'
import { kidsCurriculumEnabled, loadKidsCurriculum } from './_data/curriculum-server'
import { kidsRewardsEnabled, loadKidsRewards } from './_data/rewards-server'
import { beginKidsBookRead, equipKidsRoomItem, purchaseKidsRoomItem, recordKidsBookPage, reloadKidsRewards, setKidsDailyLimit } from './_data/rewards-actions'
import { loadKidsLibrary } from './_data/library'

export default async function KidsPage() {
  const account = await loadKidsAccount()
  if (!kidsCurriculumEnabled()) {
    const availability = await loadKidsCourse('sun-moon-v0-01')
    const initialProgress = availability.course && account.selectedId ? await loadKidsProgress(account.selectedId, availability.course.id, availability.course.revision) : undefined
    return <KidsHome availability={availability} profiles={account.profiles} onCreateProfile={account.signedIn ? createKidsProfile : undefined} onSelectProfile={account.signedIn ? selectKidsProfile : undefined} initialProgress={initialProgress} selectedProfileId={account.selectedId} />
  }
  const curriculum = account.selectedId ? await loadKidsCurriculum(account.selectedId) : undefined
  const availability = curriculum?.status === 'unavailable' ? { course: null, reason: 'source_unavailable' as const } : await loadKidsCourse(curriculum?.courseId ?? undefined)
  const child = account.selectedId
  const books = curriculum && child ? await loadKidsLibrary(curriculum) : []
  const library = books.map(book => ({ ...book, ...(kidsRewardsEnabled() && child ? {
    onBegin: beginKidsBookRead.bind(null, child, book.courseId, book.revision),
    onPage: recordKidsBookPage.bind(null, child, book.courseId, book.revision),
  } : {}) }))
  const rewards = kidsRewardsEnabled() && child ? {
    state: await loadKidsRewards(child), onReload: reloadKidsRewards.bind(null, child),
    onPurchase: purchaseKidsRoomItem.bind(null, child), onEquip: equipKidsRoomItem.bind(null, child), onSetLimit: setKidsDailyLimit.bind(null, child),
    ...(availability.course ? { onBookBegin: beginKidsBookRead.bind(null, child, availability.course.id, availability.course.revision), onBookPage: recordKidsBookPage.bind(null, child, availability.course.id, availability.course.revision) } : {}),
  } : undefined

  return <KidsHome key={account.selectedId ?? 'none'}
    library={library}
    availability={availability}
    curriculum={curriculum}
    profiles={account.profiles}
    onCreateProfile={account.signedIn ? createKidsProfile : undefined}
    onSelectProfile={account.signedIn ? selectKidsProfile : undefined}
    initialProgress={curriculum?.activityIndex}
    selectedProfileId={account.selectedId}
    rewards={rewards}
  />
}
