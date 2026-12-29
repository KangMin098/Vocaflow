// apps/web/src/app/kids/_data/course-view.ts
// Play 코스 화면 스냅샷: 지금 띄울 화면(퀴즈·보충·코스·완료·홈·다른 화면으로 이동)을 함수 없이 고른다.
// 웹 /kids/course 와 패드 앱(/api/play/v1/course)이 같은 함수를 쓴다. 화면 key 도 여기서 정한다(아이·회차가 바뀌면 새로 그린다).
import type { PlayCourseData } from '@/lib/play-port/course'
import { PLAY_APP_PATH } from '@/lib/brand'
import { loadKidsCourse } from './load-course'
import { loadKidsAccount } from './profiles'
import { loadKidsProgress } from '../actions'
import { kidsCurriculumEnabled, loadKidsCurriculum } from './curriculum-server'
import { kidsRewardsEnabled } from './rewards-server'
import { loadUnitCheckFor } from './unit-check-server'
import { loadPlayMotionView, playMotionEnabled } from './motion-server'
import { playFriendsEnabled } from './friends-server'
import { loadStoryBookId } from './story-day-server'

export async function loadPlayCourse(): Promise<PlayCourseData> {
  const account = await loadKidsAccount()
  const child = account.selectedId
  if (!child) return { view: 'redirect', to: PLAY_APP_PATH }
  if (!kidsCurriculumEnabled()) {
    const availability = await loadKidsCourse('sun-moon-v0-01')
    if (!availability.course) return { view: 'home', availability }
    const course = availability.course
    return { view: 'legacy-player', key: `${child}:${course.id}:${course.revision}`, childId: child, course, initialProgress: await loadKidsProgress(child, course.id, course.revision) }
  }
  const state = await loadKidsCurriculum(child)
  if (state.promotionLevelId) return { view: 'redirect', to: `${PLAY_APP_PATH}/assessment?kind=promotion&level=${encodeURIComponent(state.promotionLevelId)}` }
  if (state.status === 'quiz' && state.quiz) return { view: 'quiz', key: `${child}:${state.quiz.id}:${state.quiz.revision}:${state.quizAttemptNo}`, childId: child, quiz: state.quiz, attemptNo: state.quizAttemptNo }
  if (state.status === 'support' && state.quiz && state.lastQuiz) return { view: 'support', key: `${child}:${state.quiz.id}:${state.quiz.revision}:${state.lastQuiz.attemptId}:${state.supportIndex ?? 0}`, childId: child, quiz: state.quiz, supportIndex: state.supportIndex, lastQuiz: state.lastQuiz }
  // 섬 2~3 유닛 들머리 확인(§3.5) — 뜨는 아이·때만. 읽기 실패·표 없음이면 끈다(코스가 바로 열린다).
  const check = await loadUnitCheckFor(child, state)
  if (check.due) return { view: 'unit-check', key: `${child}:${check.due.quiz.id}:${check.due.quiz.revision}`, childId: child, quiz: check.due.quiz }
  const availability = state.status === 'unavailable' ? { course: null, reason: 'source_unavailable' as const } : await loadKidsCourse(state.courseId ?? undefined, state.courseRevision, child)
  if (!availability.course) return { view: 'home', availability, curriculum: state }
  const course = availability.course
  // 움직임 공장 부품(PLAY_MOTION_ENABLED): 꺼져 있으면 motion 키를 넣지 않는다 — 스냅샷이 지금과 같다.
  const motion = playMotionEnabled() ? { motion: await playMotion(child, state.completedCourseIds, course.id) } : {}
  const shared = { key: `${child}:${course.id}:${course.revision}`, childId: child, course, rewardsEnabled: kidsRewardsEnabled(), ...motion, ...(playFriendsEnabled() ? { friends: true as const } : {}) }
  if (state.status === 'done_today' || state.status === 'complete') return { view: 'complete', ...shared }
  return { view: 'player', ...shared, initialProgress: state.activityIndex }
}

/** 코스 화면 움직임 설정 + 오늘의 책 이야기(있을 때만 키를 싣는다 — 없으면 지금과 같은 값) */
async function playMotion(child: string, completedCourseIds: readonly string[], courseId: string) {
  const [view, storyBookId] = await Promise.all([loadPlayMotionView(child, completedCourseIds, courseId), loadStoryBookId(child, courseId, new Date())])
  return storyBookId ? { ...view, storyBookId } : view
}
