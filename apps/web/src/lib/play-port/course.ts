// apps/web/src/lib/play-port/course.ts
// Play 코스 화면 스냅샷 계약. 함수가 없어 JSON 으로 오간다(웹 페이지·패드 앱 API 공용).
import type { ComponentProps } from 'react'
import type { KidsCoursePlayer, KidsHome } from '@/components/kids/KidsApp'
import type { KidsQuizSupport, KidsUnitQuiz } from '@/components/kids/KidsUnitQuiz'
import type { KidsCurriculumState } from '@/app/kids/_data/curriculum'
import type { PlayMotionView } from '@/lib/play-content/motion-places'

type Course = ComponentProps<typeof KidsCoursePlayer>['course']
type Support = ComponentProps<typeof KidsQuizSupport>

export type PlayCourseData =
  | { view: 'redirect'; to: string }
  | { view: 'home'; availability: ComponentProps<typeof KidsHome>['availability']; curriculum?: ComponentProps<typeof KidsHome>['curriculum'] }
  | { view: 'legacy-player'; key: string; childId: string; course: Course; initialProgress: number }
  | { view: 'quiz'; key: string; childId: string; quiz: ComponentProps<typeof KidsUnitQuiz>['quiz']; attemptNo: number }
  /** 유닛 들머리 확인(섬 2~3, 한 번). 문항 모양은 유닛 퀴즈와 같다(정답 없음). */
  | { view: 'unit-check'; key: string; childId: string; quiz: ComponentProps<typeof KidsUnitQuiz>['quiz'] }
  | { view: 'support'; key: string; childId: string; quiz: Support['quiz']; supportIndex: Support['supportIndex']; lastQuiz: NonNullable<KidsCurriculumState['lastQuiz']> }
  /** motion: PLAY_MOTION_ENABLED === '1' 일 때만 온다(없으면 움직임 부품을 하나도 놓지 않는다) */
  | { view: 'complete'; key: string; childId: string; course: Course; rewardsEnabled: boolean; motion?: PlayMotionView; /** 61차 PLAY_FRIENDS === '1' 일 때만 */ friends?: true }
  | { view: 'player'; key: string; childId: string; course: Course; rewardsEnabled: boolean; initialProgress: number | undefined; motion?: PlayMotionView; /** 61차 PLAY_FRIENDS === '1' 일 때만 */ friends?: true }
