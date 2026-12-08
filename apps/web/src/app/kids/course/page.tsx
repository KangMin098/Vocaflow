// apps/web/src/app/kids/course/page.tsx
import { KidsComplete, KidsCoursePlayer, KidsHome } from '@/components/kids/KidsApp'
import { KidsQuizSupport, KidsUnitQuiz } from '@/components/kids/KidsUnitQuiz'
import { loadKidsCourse } from '../_data/load-course'
import { loadKidsAccount } from '../_data/profiles'
import { loadKidsProgress, submitKidsQuizSupportStep, saveKidsProgress, submitKidsUnitQuiz } from '../actions'
import { kidsCurriculumEnabled, loadKidsCurriculum } from '../_data/curriculum-server'
import { redirect } from 'next/navigation'
import { PLAY_APP_PATH } from '@/lib/brand'
import { kidsRewardsEnabled } from '../_data/rewards-server'
import { beginKidsBookRead, beginKidsCourse, recordKidsBookPage } from '../_data/rewards-actions'

export default async function KidsCoursePage() {
  const account = await loadKidsAccount()
  if (!account.selectedId) redirect(PLAY_APP_PATH)
  if (!kidsCurriculumEnabled()) {
    const availability = await loadKidsCourse('sun-moon-v0-01')
    if (!availability.course) return <KidsHome availability={availability} />
    const course = availability.course
    return <KidsCoursePlayer key={`${account.selectedId}:${course.id}:${course.revision}`} course={course} initialProgress={await loadKidsProgress(account.selectedId, course.id, course.revision)} onProgress={saveKidsProgress.bind(null, account.selectedId, course.id, course.revision)} />
  }
  const state = await loadKidsCurriculum(account.selectedId)
  if (state.promotionLevelId) redirect(`${PLAY_APP_PATH}/assessment?kind=promotion&level=${encodeURIComponent(state.promotionLevelId)}`)
  if (state.status === 'quiz' && state.quiz) return <KidsUnitQuiz key={`${account.selectedId}:${state.quiz.id}:${state.quiz.revision}:${state.quizAttemptNo}`} quiz={state.quiz} onSubmit={submitKidsUnitQuiz.bind(null, account.selectedId, state.quiz.unitId, state.quiz.revision, state.quizAttemptNo)} />
  if (state.status === 'support' && state.quiz && state.lastQuiz) return <KidsQuizSupport key={`${account.selectedId}:${state.quiz.id}:${state.quiz.revision}:${state.lastQuiz.attemptId}:${state.supportIndex ?? 0}`} quiz={state.quiz} supportIndex={state.supportIndex} lastQuiz={state.lastQuiz} onContinue={submitKidsQuizSupportStep.bind(null, account.selectedId, state.quiz.unitId, state.lastQuiz.attemptId)} />
  const availability = state.status === 'unavailable' ? { course: null, reason: 'source_unavailable' as const } : await loadKidsCourse(state.courseId ?? undefined,state.courseRevision)
  if (!availability.course) return <KidsHome availability={availability} curriculum={state} />
  const course = availability.course
  const book = kidsRewardsEnabled() ? { onBookBegin: beginKidsBookRead.bind(null, account.selectedId, course.id, course.revision), onBookPage: recordKidsBookPage.bind(null, account.selectedId, course.id, course.revision) } : {}
  if (state.status === 'done_today' || state.status === 'complete') return <KidsComplete key={`${account.selectedId}:${course.id}:${course.revision}`} course={course} {...book} />
  return <KidsCoursePlayer key={`${account.selectedId}:${course.id}:${course.revision}`} course={course} initialProgress={state.activityIndex} onProgress={saveKidsProgress.bind(null, account.selectedId, course.id, course.revision)} {...book} onCourseBegin={kidsRewardsEnabled() ? beginKidsCourse.bind(null, account.selectedId, course.id, course.revision) : undefined} />
}
