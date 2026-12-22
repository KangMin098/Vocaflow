// apps/web/src/components/kids/PlayCourseView.tsx
'use client'
import { KidsCoursePlayer, KidsHome } from './KidsApp'
import { KidsQuizSupport, KidsUnitQuiz } from './KidsUnitQuiz'
import { PlayCourseFinish, prefetchCourseFinish } from './PlayCompleteView'
import type { PlayCommands } from '@/lib/play-port/contract'
import type { PlayCourseData } from '@/lib/play-port/course'

/** 코스 스냅샷 + 데이터 입구 → 지금 할 코스 화면. 이동(redirect)은 입구 바깥(웹: 서버 이동 · 앱: 셸 상태)에서 처리한다. */
export function PlayCourseView({ data, port }: { data: Exclude<PlayCourseData, { view: 'redirect' }>; port: PlayCommands }) {
  if (data.view === 'home') return <KidsHome availability={data.availability} curriculum={data.curriculum} />
  const child = data.childId
  if (data.view === 'legacy-player') return <KidsCoursePlayer course={data.course} initialProgress={data.initialProgress} onProgress={port.saveProgress.bind(null, child, data.course.id, data.course.revision)} />
  if (data.view === 'quiz') return <KidsUnitQuiz quiz={data.quiz} onSubmit={port.submitUnitQuiz.bind(null, child, data.quiz.unitId, data.quiz.revision, data.attemptNo)} />
  if (data.view === 'unit-check') return <KidsUnitQuiz quiz={data.quiz} onSubmit={port.submitUnitCheck.bind(null, child, data.quiz.unitId)} />
  if (data.view === 'support') return <KidsQuizSupport quiz={data.quiz} supportIndex={data.supportIndex} lastQuiz={data.lastQuiz} onContinue={port.submitQuizSupportStep.bind(null, child, data.quiz.unitId, data.lastQuiz.attemptId)} />
  const course = data.course
  const book = data.rewardsEnabled ? { onBookBegin: port.beginBookRead.bind(null, child, course.id, course.revision), onBookPage: port.recordBookPage.bind(null, child, course.id, course.revision) } : {}
  // 코스 뒤 오늘의 책 자리(8차): 완료 주소와 같은 책을 코스 화면 안의 완료에도 붙인다 — 첫날에도 비지 않게(읽어 주기 책 → 그림 산책).
  if (data.view === 'complete') return <PlayCourseFinish childId={child} course={course} {...book} />
  return <KidsCoursePlayer course={course} initialProgress={data.initialProgress} onProgress={port.saveProgress.bind(null, child, course.id, course.revision)} {...book} onCourseBegin={data.rewardsEnabled ? port.beginCourse.bind(null, child, course.id, course.revision) : undefined} renderComplete={() => <PlayCourseFinish childId={child} course={course} {...book} />} onLastActivity={() => { void prefetchCourseFinish(child, course.id) }} />
}
