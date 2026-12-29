// apps/web/src/components/kids/PlayCourseView.tsx
'use client'
import { KidsCoursePlayer, KidsHome } from './KidsApp'
import { KidsQuizSupport, KidsUnitQuiz } from './KidsUnitQuiz'
import { PlayCourseFinish, prefetchCourseFinish } from './PlayCompleteView'
import { CourseGameOffer } from './papercut/motion/day/CourseGameOffer'
import { prefetchUnitEnd } from './papercut/motion/day/UnitEndGate'
import { HeroUnitEndGate, useCourseHeroes } from './PlayHeroes'
import { useStoryDay } from './papercut/motion/day/useStoryDay'
import { useDayPrefetch } from './useDayPrefetch'
import type { PlayCommands } from '@/lib/play-port/contract'
import type { PlayCourseData } from '@/lib/play-port/course'

/** 코스 스냅샷 + 데이터 입구 → 지금 할 코스 화면. 이동(redirect)은 입구 바깥(웹: 서버 이동 · 앱: 셸 상태)에서 처리한다. */
export function PlayCourseView({ data, port }: { data: Exclude<PlayCourseData, { view: 'redirect' }>; port: PlayCommands }) {
  // 이야기가 나오는 날(M5): 뜻 장면 0 · 유닛 마침 짧은 판. 움직임이 꺼졌거나 오늘의 책에 이야기가 없으면 false
  const storyDay = useStoryDay('childId' in data ? data.childId : '', 'motion' in data ? data.motion?.storyBookId : null)
  // 홈을 거치지 않고 연 코스에서도 지금 단계의 주인공이 선다(게시판 §78)
  useCourseHeroes('childId' in data ? data.childId : '', 'course' in data ? data.course.unitId : null, 'friends' in data && !!data.friends)
  // 하루 미리 받기(60차 5): 그날 코스 · 오늘의 책 소리를 받아 둔다 — 도중에 망이 끊겨도 그날은 끝까지 소리가 난다.
  useDayPrefetch('childId' in data ? data.childId : null, data.view === 'player' || data.view === 'legacy-player' ? data.course : null)
  if (data.view === 'home') return <KidsHome availability={data.availability} curriculum={data.curriculum} />
  const child = data.childId
  if (data.view === 'legacy-player') return <KidsCoursePlayer course={data.course} initialProgress={data.initialProgress} onProgress={port.saveProgress.bind(null, child, data.course.id, data.course.revision)} />
  if (data.view === 'quiz') return <KidsUnitQuiz quiz={data.quiz} onSubmit={port.submitUnitQuiz.bind(null, child, data.quiz.unitId, data.quiz.revision, data.attemptNo)} />
  if (data.view === 'unit-check') return <KidsUnitQuiz quiz={data.quiz} onSubmit={port.submitUnitCheck.bind(null, child, data.quiz.unitId)} />
  if (data.view === 'support') return <KidsQuizSupport quiz={data.quiz} supportIndex={data.supportIndex} lastQuiz={data.lastQuiz} onContinue={port.submitQuizSupportStep.bind(null, child, data.quiz.unitId, data.lastQuiz.attemptId)} />
  const course = data.course
  const book = data.rewardsEnabled ? { onBookBegin: port.beginBookRead.bind(null, child, course.id, course.revision), onBookPage: port.recordBookPage.bind(null, child, course.id, course.revision) } : {}
  // 코스 뒤 오늘의 책 자리(8차): 완료 주소와 같은 책을 코스 화면 안의 완료에도 붙인다 — 첫날에도 비지 않게(읽어 주기 책 → 그림 산책).
  // 움직임(PLAY_MOTION_ENABLED): data.motion 이 없으면 아래는 지금과 같다. 「한 번 더」는 마친 화면 위의 단추 하나 — 코스·책을 막지 않는다(M7).
  const finish = () => <>
    <PlayCourseFinish childId={child} course={course} {...book} />
    {data.motion && <CourseGameOffer course={course} childId={child} gate={data.motion.gate} />}
  </>
  if (data.view === 'complete') return finish()
  return <KidsCoursePlayer course={course} initialProgress={data.initialProgress} onProgress={port.saveProgress.bind(null, child, course.id, course.revision)} {...book} onCourseBegin={data.rewardsEnabled ? port.beginCourse.bind(null, child, course.id, course.revision) : undefined} renderComplete={() => <HeroUnitEndGate child={child} course={course} enabled={!!data.motion} short={storyDay}>{finish()}</HeroUnitEndGate>} onLastActivity={() => { void prefetchCourseFinish(child, course.id); if (data.motion) prefetchUnitEnd(course) }} {...(data.motion ? { motion: data.motion } : {})} quietScenes={storyDay} />
}
