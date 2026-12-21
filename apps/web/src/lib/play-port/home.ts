// apps/web/src/lib/play-port/home.ts
// Play 홈 스냅샷 계약과, 스냅샷 + PlayPort → KidsHome props 묶기. 서버 액션을 직접 import 하지 않는다(패드 앱 번들에서도 쓰인다).
import type { ComponentProps } from 'react'
import type { KidsHome } from '@/components/kids/KidsApp'
import type { loadKidsLibrary } from '@/app/kids/_data/library'
import type { loadPlayReview } from '@/app/kids/_data/word-memory-server'
import type { PlayCommands } from './contract'

type HomeProps = ComponentProps<typeof KidsHome>
type Expansion = NonNullable<HomeProps['expansion']>
type ExpansionCallbacks = 'onSaveSchedule' | 'onReloadWorksheets' | 'onFavorite' | 'onPraise' | 'onOpenPraise' | 'onLoadAssessment' | 'onSubmitAssessment' | 'onLevel'

type HomeBase = { profiles: NonNullable<HomeProps['profiles']>; selectedProfileId: string | null; signedIn: boolean; availability: HomeProps['availability'] }
/** 함수가 없는 홈 데이터(JSON 으로 오갈 수 있다). */
export type PlayHomeData =
  | HomeBase & { mode: 'legacy'; initialProgress?: number }
  | HomeBase & {
    mode: 'curriculum'
    curriculum?: HomeProps['curriculum']
    books: Awaited<ReturnType<typeof loadKidsLibrary>>
    originals: NonNullable<HomeProps['originals']>
    expansion?: Omit<Expansion, ExpansionCallbacks>
    review?: Awaited<ReturnType<typeof loadPlayReview>>
    rewardsEnabled: boolean
    /** 나의 영어 나무(실제 기록으로만). 읽기 실패·아이 미선택이면 null. */
    growth?: import('@/lib/play-content/growth').PlayGrowth | null
    /** 다시 떠올리기·다시 만나기 첫 응답 정답 누계(서버 판정 기록 수). 세지 못했거나 아이 미선택이면 null — 그 배지 묶음을 그리지 않는다. */
    recallCorrect?: number | null
    rewards?: NonNullable<HomeProps['rewards']>['state']
    /** 홈 첫 순서의 오늘의 책(PLAY_METHOD_ALIGNMENT_DESIGN §3.2 — 다음 날로 밀리지 않는다). 둘 자리가 아니면 null. */
    todayBook?: import('@/lib/play-content/book-reads').TodayBookPick | null
    /** 구간 가에서 읽어 줄 책이 없을 때만 — 그림 산책 후보(계약 판 10). 기기가 하루 한 권을 고른다. */
    pictureWalks?: import('@/lib/play-content/picture-walk').PictureWalkBook[]
  }

/** 스냅샷과 포트로 KidsHome props 를 만든다. 아이 id 는 스냅샷에서 묶는다(화면은 아이 id 를 몰라도 된다). */
export function bindHome(data: PlayHomeData, port: PlayCommands): HomeProps {
  const profileActions = data.signedIn ? { onCreateProfile: port.createProfile, onSelectProfile: port.selectProfile } : {}
  if (data.mode === 'legacy') return { availability: data.availability, profiles: data.profiles, ...profileActions, initialProgress: data.initialProgress, selectedProfileId: data.selectedProfileId }
  const child = data.selectedProfileId
  const course = data.availability.course
  const expansion = child && data.expansion ? {
    ...data.expansion,
    onSaveSchedule: port.saveLearningSchedule.bind(null, child), onReloadWorksheets: port.reloadWorksheets.bind(null, child),
    onFavorite: port.setBookFavorite.bind(null, child), onPraise: port.sendPraise.bind(null, child), onOpenPraise: port.openPraise.bind(null, child),
    onLoadAssessment: port.loadAssessment.bind(null, child), onSubmitAssessment: port.submitAssessment.bind(null, child), onLevel: port.setLevel.bind(null, child),
  } : undefined
  const rewardsOn = data.rewardsEnabled && !!child
  const library = data.books.map(book => ({ ...book, ...(rewardsOn && child ? {
    onBegin: port.beginBookRead.bind(null, child, book.courseId, book.revision),
    onPage: port.recordBookPage.bind(null, child, book.courseId, book.revision),
  } : {}) }))
  const rewards = rewardsOn && child && data.rewards ? {
    state: data.rewards, onReload: port.reloadRewards.bind(null, child),
    onPurchase: port.purchaseRoomItem.bind(null, child), onEquip: port.equipRoomItem.bind(null, child), onSetLimit: port.setDailyLimit.bind(null, child),
    ...(course ? { onBookBegin: port.beginBookRead.bind(null, child, course.id, course.revision), onBookPage: port.recordBookPage.bind(null, child, course.id, course.revision) } : {}),
  } : undefined
  return {
    review: data.review, growth: data.growth, recallCorrect: data.recallCorrect ?? null, onReview: port.submitReview, library, originals: data.originals, expansion,
    availability: data.availability, curriculum: data.curriculum, profiles: data.profiles, ...profileActions,
    initialProgress: data.curriculum?.activityIndex, selectedProfileId: data.selectedProfileId, rewards,
  }
}
