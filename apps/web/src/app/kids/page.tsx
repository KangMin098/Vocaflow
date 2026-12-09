// apps/web/src/app/kids/page.tsx
import { KidsHome } from '@/components/kids/KidsApp'
import { loadKidsCourse, loadKidsCourses } from './_data/load-course'
import { loadKidsAccount } from './_data/profiles'
import { createKidsProfile, loadKidsProgress, selectKidsProfile } from './actions'
import { kidsCurriculumEnabled, loadKidsCurriculum } from './_data/curriculum-server'
import { kidsRewardsEnabled, loadKidsRewards } from './_data/rewards-server'
import { beginKidsBookRead, equipKidsRoomItem, purchaseKidsRoomItem, recordKidsBookPage, reloadKidsRewards, setKidsDailyLimit } from './_data/rewards-actions'
import { loadKidsLibrary } from './_data/library'
import { playBundlesEnabled, loadPlayCatalog } from './_data/bundle-server'
import { loadPlayExpansion, loadPlayAssessment, submitPlayAssessment, setPlayBookFavorite, sendPlayPraise, openPlayPraise, setPlayLevel } from './_data/expansion-actions'
import { activityWords } from '@/components/kids/contracts'
import { projectGuardianPreview } from '@/lib/play-content/guardian-preview'
import { loadPlayLearningSchedule } from './_data/learning-schedule-server'
import { savePlayLearningSchedule } from './_data/learning-schedule-actions'
import { loadPlayWorksheets } from './_data/worksheets-server'
import { reloadPlayWorksheets } from './_data/worksheets-actions'
import { projectPlayMagazine } from './_data/magazine'
import { loadPublishedPlayStories } from './_data/published-stories'
import { loadPlayOriginalBooks } from './_data/original-books'
import { loadPlayReview } from './_data/word-memory-server'
import { submitPlayReview } from './_data/review-actions'

export default async function KidsPage() {
  const account = await loadKidsAccount()
  if (!kidsCurriculumEnabled()) {
    const availability = await loadKidsCourse('sun-moon-v0-01')
    const initialProgress = availability.course && account.selectedId ? await loadKidsProgress(account.selectedId, availability.course.id, availability.course.revision) : undefined
    return <KidsHome availability={availability} profiles={account.profiles} onCreateProfile={account.signedIn ? createKidsProfile : undefined} onSelectProfile={account.signedIn ? selectKidsProfile : undefined} initialProgress={initialProgress} selectedProfileId={account.selectedId} />
  }
  const curriculum = account.selectedId ? await loadKidsCurriculum(account.selectedId) : undefined
  const availability = curriculum?.status === 'unavailable' ? { course: null, reason: 'source_unavailable' as const } : await loadKidsCourse(curriculum?.courseId ?? undefined, curriculum?.courseRevision)
  const child = account.selectedId
  const books = curriculum && child ? await loadKidsLibrary(curriculum) : []
  const expansionState = playBundlesEnabled() && child ? await loadPlayExpansion(child) : null
  const publicCatalog = expansionState?.available ? await loadPlayCatalog() : null
  const previewCourses = publicCatalog ? await loadKidsCourses(publicCatalog.courses.map(course => course.id)) : []
  const magazineWords = Array.from(new Map(books.flatMap(book => activityWords(book.activity)).map(word => [word.word, word])).values())
  const worksheets = child && expansionState?.available ? await loadPlayWorksheets(child) : undefined
  const stories = child && expansionState?.available ? await loadPublishedPlayStories(child) : []
  const review = child && expansionState?.available ? await loadPlayReview(child, new Date()) : undefined
  const expansion = child && expansionState?.available && publicCatalog ? {
    childId: child, state: expansionState, islands: [...publicCatalog.islands], units: [...publicCatalog.units],
    words: magazineWords, stories, practiceCourses: previewCourses, reviewWeek: review?.week ?? [],
    magazine: projectPlayMagazine(books, magazineWords, worksheets, new Date(), stories),
    completedUnitIds: publicCatalog.units.filter(unit => unit.courseIds.every(id => curriculum?.completedCourseIds.includes(id))).map(unit => unit.id),
    currentUnitId: curriculum?.unitId ?? null,
    curriculumPreview: previewCourses.length ? projectGuardianPreview({ ...publicCatalog, courses: previewCourses }) : [],
    learningSchedule: await loadPlayLearningSchedule(child), onSaveSchedule: savePlayLearningSchedule.bind(null, child),
    worksheets, onReloadWorksheets: reloadPlayWorksheets.bind(null, child),
    onFavorite: setPlayBookFavorite.bind(null,child), onPraise: sendPlayPraise.bind(null,child), onOpenPraise: openPlayPraise.bind(null,child),
    onLoadAssessment: loadPlayAssessment.bind(null,child), onSubmitAssessment: submitPlayAssessment.bind(null,child), onLevel: setPlayLevel.bind(null,child),
  } : undefined
  const originals = child ? await loadPlayOriginalBooks() : []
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
    review={review}
    onReview={submitPlayReview}
    library={library}
    originals={originals}
    expansion={expansion}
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
