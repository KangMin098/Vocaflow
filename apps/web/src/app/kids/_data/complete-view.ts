// apps/web/src/app/kids/_data/complete-view.ts
// Play 완료 화면 스냅샷(함수 없음): 웹 /kids/complete 와 패드 앱(/api/play/v1/complete)이 같은 함수를 쓴다.
import type { PlayCompleteData } from '@/lib/play-port/complete'
import { loadKidsCourse, loadKidsCourses } from './load-course'
import { loadKidsAccount } from './profiles'
import { loadKidsProgress } from '../actions'
import { kidsCurriculumEnabled, loadKidsCurriculum } from './curriculum-server'
import { kidsRewardsEnabled } from './rewards-server'
import { loadDayBookFor } from './today-book-server'
import { KIDS_COURSES } from './catalog'
import { activityWords } from '@/components/kids/contracts'
import type { KidsCourse } from '@/components/kids/contracts'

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
  const { course } = completedId ? await loadKidsCourse(completedId, undefined, child ?? undefined) : { course: null }
  if (!course) return { view: 'none' }
  // 오늘의 책(§3.2) — 오늘 아직 읽지 않았으면 코스 뒤에 둔다(다음 날로 밀지 않는다). 실패해도 완료 화면은 그대로 연다.
  const day = child && state ? await loadDayBookFor('complete', child, new Date()).catch(() => null) : null
  return { view: 'complete', childId: child, course, rewardsEnabled: kidsRewardsEnabled() && !!child, todayBook: day?.todayBook ?? null, pictureWalks: day?.pictureWalks ?? [], metBefore: await loadWordsMetBefore(state?.completedCourseIds ?? [], course.id, child ?? undefined) }
}

/**
 * 이번 코스보다 앞서 끝낸 코스들의 낱말(소문자) — 완료 화면의 「처음 만난 낱말」을 가른다. 목록에 없는 코스는 건너뛴다.
 * extra: 고정 표(유닛 1~4) 밖의 카탈로그 코스(15차 — 유닛 5부터는 고정 표에 없어 둘째 날에도 같은 낱말이 「처음」으로 세어졌다).
 */
export function wordsMetBefore(completedCourseIds: readonly string[], currentCourseId: string, extra: readonly KidsCourse[] = []): string[] {
  const words = new Set<string>()
  for (const id of completedCourseIds) {
    if (id === currentCourseId) continue
    const course = KIDS_COURSES.find(item => item.id === id) ?? extra.find(item => item.id === id)
    if (course) for (const word of course.activities.flatMap(activityWords)) words.add(word.word.toLowerCase())
  }
  return [...words].sort()
}

/** wordsMetBefore 에 고정 표 밖의 끝낸 코스를 카탈로그에서 읽어 넘긴다. 읽지 못하면 고정 표만(지금처럼). */
export async function loadWordsMetBefore(completedCourseIds: readonly string[], currentCourseId: string, childId?: string): Promise<string[]> {
  const missing = [...new Set(completedCourseIds)].filter(id => id !== currentCourseId && !KIDS_COURSES.some(item => item.id === id))
  const extra = missing.length ? await loadKidsCourses(missing, undefined, childId).catch(() => [] as KidsCourse[]) : []
  return wordsMetBefore(completedCourseIds, currentCourseId, extra)
}
