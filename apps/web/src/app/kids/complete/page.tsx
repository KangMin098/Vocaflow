// apps/web/src/app/kids/complete/page.tsx
// Play 완료(웹 입구): 스냅샷은 loadPlayComplete, 동작은 서버 액션 포트. 패드 앱은 같은 스냅샷을 /api/play/v1/complete 로 받는다.
import { PlayCompleteView } from '@/components/kids/PlayCompleteView'
import { loadPlayComplete } from '../_data/complete-view'
import { serverActionPort } from '../_data/port'

export default async function KidsCompletePage() {
  return <PlayCompleteView data={await loadPlayComplete()} port={serverActionPort} />
}
