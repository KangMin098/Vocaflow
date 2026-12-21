// apps/web/src/app/kids/_data/complete-view.ts
// Play 완료 화면 스냅샷(함수 없음): 웹 /kids/complete 와 패드 앱(/api/play/v1/complete)이 같은 함수를 쓴다.
import type { PlayCompleteData } from '@/lib/play-port/complete'
import { loadKidsCourse } from './load-course'
import { loadKidsAccount } from './profiles'
import { loadKidsProgress } from '../actions'
import { kidsCurriculumEnabled, loadKidsCurriculum } from './curriculum-server'
import { kidsRewardsEnabled } from './rewards-server'
import { loadDayBookFor } from './today-book-server'
import { KIDS_COURSES } from './catalog'
import { activityWords } from '@/components/kids/contracts'

export async function loadPlayComplete(): Promise<PlayCompleteData> {
  const account = await loadKidsAccount()
  const child = account.selectedId
  if (!kidsCurriculumEnabled()) {
    const { course } = await loadKidsCourse('sun-moon-v0-01')
    const done = !!course && !!child && await loadKidsProgress(child, course.id, course.revision) === course.activities.length
    return done ? { view: 'complete', childId: child, course: course!, rewardsEnabled: false } : { view: 'none' }
  }
  const state = child ? await loadKidsCurriculum(child) : null
  const completedId = state?.completedCourseIds.at(-1)
  const { course } = completedId ? await loadKidsCourse(completedId) : { course: null }
  if (!course) return { view: 'none' }
  // 오늘의 책(§3.2) — 오늘 아직 읽지 않았으면 코스 뒤에 둔다(다음 날로 밀지 않는다). 실패해도 완료 화면은 그대로 연다.
  const day = child && state ? await loadDayBookFor('complete', child, new Date()).catch(() => null) : null
  return { view: 'complete', childId: child, course, rewardsEnabled: kidsRewardsEnabled() && !!child, todayBook: day?.todayBook ?? null, pictureWalks: day?.pictureWalks ?? [], metBefore: wordsMetBefore(state?.completedCourseIds ?? [], course.id) }
}

/** 이번 코스보다 앞서 끝낸 코스들의 낱말(소문자) — 완료 화면의 「처음 만난 낱말」을 가른다. 목록에 없는 코스는 건너뛴다. */
export function wordsMetBefore(completedCourseIds: readonly string[], currentCourseId: string): string[] {
  const words = new Set<string>()
  for (const id of completedCourseIds) {
    if (id === currentCourseId) continue
    const course = KIDS_COURSES.find(item => item.id === id)
    if (course) for (const word of course.activities.flatMap(activityWords)) words.add(word.word.toLowerCase())
  }
  return [...words].sort()
}
