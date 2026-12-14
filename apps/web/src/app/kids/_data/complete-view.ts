// apps/web/src/app/kids/_data/complete-view.ts
// Play 완료 화면 스냅샷(함수 없음): 웹 /kids/complete 와 패드 앱(/api/play/v1/complete)이 같은 함수를 쓴다.
import type { PlayCompleteData } from '@/lib/play-port/complete'
import { loadKidsCourse } from './load-course'
import { loadKidsAccount } from './profiles'
import { loadKidsProgress } from '../actions'
import { kidsCurriculumEnabled, loadKidsCurriculum } from './curriculum-server'
import { kidsRewardsEnabled } from './rewards-server'
import { loadTodayBookFor } from './today-book-server'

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
  // 오늘의 책(§5.2) — 예산 15분이면 여기 두지 않고 다음 날 홈 첫 순서로. 실패해도 완료 화면은 그대로 연다.
  const todayBook = child && state ? await loadTodayBookFor('complete', child, new Date()).catch(() => null) : null
  return { view: 'complete', childId: child, course, rewardsEnabled: kidsRewardsEnabled() && !!child, todayBook }
}
