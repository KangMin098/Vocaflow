// apps/web/src/app/kids/_data/home.ts
// Play 홈 스냅샷: 화면에 필요한 데이터만(함수 없음) 모은다. 웹 페이지와 패드 앱 API(/api/play/v1/home)가 같은 함수를 쓴다.
import type { PlayHomeData } from '@/lib/play-port/home'
import { activityWords } from '@/components/kids/contracts'
import { projectGuardianPreview } from '@/lib/play-content/guardian-preview'
import { loadKidsCourse, loadKidsCourses } from './load-course'
import { guardianClient, loadKidsAccount } from './profiles'
import { loadSchoolGrade } from './day-plan-server'
import { loadKidsProgress } from '../actions'
import { kidsCurriculumContext, kidsCurriculumEnabled, loadKidsCurriculum } from './curriculum-server'
import { kidsRewardsEnabled, loadKidsRewards } from './rewards-server'
import { loadKidsLibrary } from './library'
import { playBundlesEnabled, loadPlayCatalog } from './bundle-server'
import { loadPlayExpansion } from './expansion-actions'
import { loadPlayLearningSchedule } from './learning-schedule-server'
import { loadPlayWorksheets } from './worksheets-server'
import { projectPlayMagazine } from './magazine'
import { loadPublishedPlayStories } from './published-stories'
import { loadPlayOriginalBooks } from './original-books'
import { loadPlayGrowthHub, loadPlayReview } from './word-memory-server'
import { loadDayBookFor } from './today-book-server'
import { loadOpenSeaBooks } from './open-sea-server'
import { devGuideBranchOpen } from './guide-server'
import { island2CompletedCourses } from '@/lib/play-content/island2-speech-practice'
import { openSeaEntrance } from '@/lib/play-content/scope'
import { loadWordFriends, playFriendsEnabled } from './friends-server'

export async function loadPlayHome(now: Date): Promise<PlayHomeData> {
  const account = await loadKidsAccount()
  const base = { profiles: account.profiles, selectedProfileId: account.selectedId, signedIn: account.signedIn }
  if (!kidsCurriculumEnabled()) {
    const availability = await loadKidsCourse('sun-moon-v0-01')
    const initialProgress = availability.course && account.selectedId ? await loadKidsProgress(account.selectedId, availability.course.id, availability.course.revision) : undefined
    return { mode: 'legacy', ...base, availability, initialProgress }
  }
  const curriculum = account.selectedId ? await loadKidsCurriculum(account.selectedId) : undefined
  const availability = curriculum?.status === 'unavailable' ? { course: null, reason: 'source_unavailable' as const } : await loadKidsCourse(curriculum?.courseId ?? undefined, curriculum?.courseRevision, account.selectedId ?? undefined)
  const child = account.selectedId
  const books = curriculum && child ? await loadKidsLibrary(curriculum, child) : []
  const expansionState = playBundlesEnabled() && child ? await loadPlayExpansion(child) : null
  const publicCatalog = expansionState?.available && child ? await loadPlayCatalog(child) : null
  const previewCourses = publicCatalog ? await loadKidsCourses(publicCatalog.courses.map(course => course.id), undefined, child ?? undefined) : []
  // 기록을 못 읽으면 연습 과제도 만들지 않는다. 서버가 확인한 완료 코스와 같은 개정만 쓴다.
  const speechPracticeCourses = child && publicCatalog ? await kidsCurriculumContext(child, now)
    .then(context => island2CompletedCourses(context.catalog?.islands ?? [], previewCourses, context.progress)).catch(() => []) : []
  const magazineWords = Array.from(new Map(books.flatMap(book => activityWords(book.activity)).map(word => [word.word, word])).values())
  const worksheets = child && expansionState?.available ? await loadPlayWorksheets(child) : undefined
  const stories = child && expansionState?.available ? await loadPublishedPlayStories(child) : []
  const review = child && expansionState?.available ? await loadPlayReview(child, now) : undefined
  const expansion = child && expansionState?.available && publicCatalog ? {
    childId: child, state: expansionState, islands: [...publicCatalog.islands], units: [...publicCatalog.units],
    words: magazineWords, stories, practiceCourses: previewCourses, speechPracticeCourses, reviewWeek: review?.week ?? [],
    magazine: projectPlayMagazine(books, magazineWords, worksheets, now, stories),
    completedUnitIds: publicCatalog.units.filter(unit => unit.courseIds.every(id => curriculum?.completedCourseIds.includes(id))).map(unit => unit.id),
    currentUnitId: curriculum?.unitId ?? null,
    // 주인공 고르는 화면의 차례 · 짓기 자판에만 — 보호자가 넣은 값만, 못 읽으면 null(정한 차례)
    schoolGrade: await (async () => { const { db, guardianId } = await guardianClient(); return loadSchoolGrade(db, guardianId, child) })().catch(() => null),
    // 57차: 서버에 둔 고른 주인공 · 지은 말(hero_picks) — 기기 값과 견줘 늦게 고친 쪽을 쓴다(useHomeHeroes). 칸이 없거나 못 읽으면 null(기기 값만)
    heroServer: await (async () => { const { db, guardianId } = await guardianClient(); const { data, error } = await db.from('kids_child_profiles').select('hero_picks').eq('id', child).eq('guardian_id', guardianId).maybeSingle(); return error ? null : ((data as { hero_picks?: unknown } | null)?.hero_picks ?? null) })().catch(() => null),
    // 열린 바다: 마지막 섬의 유닛을 모두 마치면 들머리를 연다. 운영 책 수는 어드민의 열린 바다 쓰임 판정(관리 계약)이 오기 전까지 0 — 빈 책장.
    // 56차: 개발에서만 혼자 읽기 'open' 책 수 — 들머리가 열린 아이와 개발 가지가 열린 아이(PLAY_DEV_GUIDE_CHILD_IDS)에게만 센다.
    openSeaOpen: openSeaEntrance(publicCatalog.islands, publicCatalog.units.filter(unit => unit.courseIds.every(id => curriculum?.completedCourseIds.includes(id))).map(unit => unit.id)),
    openSeaBooks: 0,
    curriculumPreview: previewCourses.length ? projectGuardianPreview({ ...publicCatalog, courses: previewCourses }) : [],
    learningSchedule: await loadPlayLearningSchedule(child), worksheets,
    // 61차 말벗(PLAY_FRIENDS === '1' 일 때만): 만난 말벗과 그 모습. 꺼져 있으면 키가 없다 — 지금과 같다
    ...(playFriendsEnabled() ? { friends: await loadWordFriends(child, publicCatalog.units.filter(unit => unit.courseIds.every(id => curriculum?.completedCourseIds.includes(id))).map(unit => unit.id), now) } : {}),
  } : undefined
  if (expansion && child && (expansion.openSeaOpen || devGuideBranchOpen(child))) expansion.openSeaBooks = (await loadOpenSeaBooks().catch(() => ({ shelf: [] }))).shelf.length
  const originals = child ? await loadPlayOriginalBooks() : []
  const rewardsEnabled = kidsRewardsEnabled() && !!child
  // 나무와 다시 떠올리기 정답 누계는 같은 소유 확인 한 번으로 함께 읽는다(왕복을 늘리지 않는다).
  const hub = child ? await loadPlayGrowthHub(child, now) : { growth: null, recallCorrect: null }
  // 오늘의 책 홈 첫 순서(§3.2 하루 순서)와 구간 가의 그림 산책 후보(계약 판 10). 실패해도 홈은 연다.
  const day = child && curriculum && curriculum.status !== 'unavailable' ? await loadDayBookFor('home', child, now).catch(() => null) : null
  return {
    mode: 'curriculum', ...base, availability, curriculum, books, originals, expansion, review, rewardsEnabled,
    growth: hub.growth, recallCorrect: hub.recallCorrect,
    rewards: rewardsEnabled && child ? await loadKidsRewards(child) : undefined,
    todayBook: day?.todayBook ?? null,
    pictureWalks: day?.pictureWalks ?? [],
  }
}
