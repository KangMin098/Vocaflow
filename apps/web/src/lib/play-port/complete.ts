// apps/web/src/lib/play-port/complete.ts
// Play 완료 화면 스냅샷 계약(JSON). 화면 묶기는 PlayCompleteView 가 한다.
import type { ComponentProps } from 'react'
import type { KidsComplete } from '@/components/kids/KidsApp'
import type { TodayBookPick } from '@/lib/play-content/book-reads'

export type PlayCompleteData =
  | { view: 'none' }
  | { view: 'complete'; childId: string | null; course: ComponentProps<typeof KidsComplete>['course']; rewardsEnabled: boolean; /** 코스 뒤 별도 순서(코스 revision 밖). 읽지 않은 책이 없으면 없음. */ todayBook?: TodayBookPick | null }
