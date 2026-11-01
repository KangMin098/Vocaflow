// apps/web/src/app/(main)/reports/page.tsx
// 주간 Report Card (리틀팍스 월리포트 이식, LEARNER_MANAGEMENT P2).
// daily_activity(P0) 주간 집계 + Empathetic 코멘트. 생성은 클라 "갱신" 버튼(server action).
// 읽기 실패는 빈 목록이 아니라 상태로 넘긴다 — 「다시 불러오기」는 이 페이지를 다시 읽을 뿐 생성하지 않는다.

import { ReportsClient } from '@/components/reports/ReportsClient'
import { Screen } from '@/components/ui/ios'
import { fetchRecentReports } from '@/lib/learner/weekly-report'

export const metadata = {
  title: '주간 리포트',
  description: '주마다 학습을 돌아보는 Report Card',
}

export default async function ReportsPage() {
  const read = await fetchRecentReports(8)
  return (
    <Screen width="content" background="bg2" padX="md">
      <ReportsClient read={read} />
    </Screen>
  )
}
