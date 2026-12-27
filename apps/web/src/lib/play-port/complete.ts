// apps/web/src/lib/play-port/complete.ts
// Play 완료 화면 스냅샷 계약(JSON). 화면 묶기는 PlayCompleteView 가 한다.
import type { ComponentProps } from 'react'
import type { KidsComplete } from '@/components/kids/KidsApp'
import type { TodayBookPick } from '@/lib/play-content/book-reads'

export type PlayCompleteData =
  | { view: 'none' }
  | { view: 'complete'; childId: string | null; course: ComponentProps<typeof KidsComplete>['course']; rewardsEnabled: boolean; /** 앞서 끝낸 코스에서 이미 만난 낱말(소문자). 없으면 처음/다시를 나누지 않는다. */ metBefore?: string[]; /** 코스 뒤 별도 순서(코스 revision 밖). 읽지 않은 책이 없으면 없음. */ todayBook?: TodayBookPick | null; /** 구간 가에서 읽어 줄 책이 없을 때만 그림 산책 후보(계약 판 10). */ pictureWalks?: import('@/lib/play-content/picture-walk').PictureWalkBook[] }
