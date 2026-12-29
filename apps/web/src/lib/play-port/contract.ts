// apps/web/src/lib/play-port/contract.ts
/**
 * PlayPort — Play 화면과 데이터 입구 사이의 단일 경계(docs/vocaflow-2.0/PLAY_APP_ARCHITECTURE.md §3-1).
 * 웹은 서버 액션(serverActionPort), 패드 앱은 HTTP(/api/play/v1) 구현을 같은 모양으로 꽂는다.
 * 화면은 이 계약만 안다. 이름은 출시된 앱이 부르는 API 이름이 되므로 바꾸지 않는다(새 이름을 더한다).
 */
import type { createKidsProfile, loadKidsProgress, saveKidsProgress, selectKidsProfile, submitKidsQuizSupportStep, submitKidsUnitQuiz } from '@/app/kids/actions'
import type { loadPlayAssessment, openPlayPraise, sendPlayPraise, setPlayBookFavorite, setPlayLevel, submitPlayAssessment } from '@/app/kids/_data/expansion-actions'
import type { savePlayLearningSchedule } from '@/app/kids/_data/learning-schedule-actions'
import type { submitPlayRecall, submitPlayReview } from '@/app/kids/_data/review-actions'
import type { beginKidsBookRead, beginKidsCourse, equipKidsRoomItem, purchaseKidsRoomItem, recordKidsBookPage, reloadKidsRewards, setKidsDailyLimit } from '@/app/kids/_data/rewards-actions'
import type { reloadPlayWorksheets } from '@/app/kids/_data/worksheets-actions'
import type { submitPlayUnitCheck } from '@/app/kids/_data/unit-check-actions'

/** 화면이 부르는 모든 동작. 아이 id 가 필요한 동작은 첫 인자가 childId 다(서버가 보호자 소유를 다시 확인한다). */
export interface PlayCommands {
  createProfile: typeof createKidsProfile
  selectProfile: typeof selectKidsProfile
  loadProgress: typeof loadKidsProgress
  saveProgress: typeof saveKidsProgress
  submitUnitQuiz: typeof submitKidsUnitQuiz
  submitQuizSupportStep: typeof submitKidsQuizSupportStep
  setBookFavorite: typeof setPlayBookFavorite
  sendPraise: typeof sendPlayPraise
  openPraise: typeof openPlayPraise
  setLevel: typeof setPlayLevel
  loadAssessment: typeof loadPlayAssessment
  submitAssessment: typeof submitPlayAssessment
  saveLearningSchedule: typeof savePlayLearningSchedule
  submitReview: typeof submitPlayReview
  submitRecall: typeof submitPlayRecall
  reloadRewards: typeof reloadKidsRewards
  beginCourse: typeof beginKidsCourse
  purchaseRoomItem: typeof purchaseKidsRoomItem
  equipRoomItem: typeof equipKidsRoomItem
  setDailyLimit: typeof setKidsDailyLimit
  beginBookRead: typeof beginKidsBookRead
  recordBookPage: typeof recordKidsBookPage
  reloadWorksheets: typeof reloadPlayWorksheets
  submitUnitCheck: typeof submitPlayUnitCheck
}

export type PlayCommandName = keyof PlayCommands

/** API 경로 이름 목록(/api/play/v1/<name>). 계약 테스트가 PlayCommands 와 같은지 검사한다. */
export const PLAY_COMMAND_NAMES = [
  'createProfile', 'selectProfile', 'loadProgress', 'saveProgress', 'submitUnitQuiz', 'submitQuizSupportStep',
  'setBookFavorite', 'sendPraise', 'openPraise', 'setLevel', 'loadAssessment', 'submitAssessment',
  'saveLearningSchedule', 'submitReview', 'reloadRewards', 'beginCourse', 'purchaseRoomItem', 'equipRoomItem',
  'setDailyLimit', 'beginBookRead', 'recordBookPage', 'reloadWorksheets', 'submitRecall', 'submitUnitCheck',
] as const satisfies readonly PlayCommandName[]
