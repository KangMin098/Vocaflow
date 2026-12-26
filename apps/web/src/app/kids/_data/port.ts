// apps/web/src/app/kids/_data/port.ts
// 웹 Play 의 PlayPort: 기존 서버 액션을 계약 이름으로 묶는다. 서버 컴포넌트가 이 객체를 클라이언트 화면에 넘긴다(서버 액션 참조라 직렬화된다).
import type { PlayCommands } from '@/lib/play-port/contract'
import { createKidsProfile, loadKidsProgress, saveKidsProgress, selectKidsProfile, submitKidsQuizSupportStep, submitKidsUnitQuiz } from '../actions'
import { loadPlayAssessment, openPlayPraise, sendPlayPraise, setPlayBookFavorite, setPlayLevel, submitPlayAssessment } from './expansion-actions'
import { savePlayLearningSchedule } from './learning-schedule-actions'
import { submitPlayRecall, submitPlayReview } from './review-actions'
import { beginKidsBookRead, beginKidsCourse, equipKidsRoomItem, purchaseKidsRoomItem, recordKidsBookPage, reloadKidsRewards, setKidsDailyLimit } from './rewards-actions'
import { reloadPlayWorksheets } from './worksheets-actions'
import { submitPlayUnitCheck } from './unit-check-actions'

export const serverActionPort: PlayCommands = {
  createProfile: createKidsProfile, selectProfile: selectKidsProfile, loadProgress: loadKidsProgress, saveProgress: saveKidsProgress,
  submitUnitQuiz: submitKidsUnitQuiz, submitQuizSupportStep: submitKidsQuizSupportStep,
  setBookFavorite: setPlayBookFavorite, sendPraise: sendPlayPraise, openPraise: openPlayPraise, setLevel: setPlayLevel,
  loadAssessment: loadPlayAssessment, submitAssessment: submitPlayAssessment,
  saveLearningSchedule: savePlayLearningSchedule, submitReview: submitPlayReview, submitRecall: submitPlayRecall,
  reloadRewards: reloadKidsRewards, beginCourse: beginKidsCourse, purchaseRoomItem: purchaseKidsRoomItem, equipRoomItem: equipKidsRoomItem,
  setDailyLimit: setKidsDailyLimit, beginBookRead: beginKidsBookRead, recordBookPage: recordKidsBookPage, reloadWorksheets: reloadPlayWorksheets,
  submitUnitCheck: submitPlayUnitCheck,
}
