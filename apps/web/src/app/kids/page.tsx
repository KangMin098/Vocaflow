// apps/web/src/app/kids/page.tsx
// Play 홈(웹 입구): 스냅샷은 loadPlayHome, 동작은 서버 액션 포트. 패드 앱은 같은 스냅샷·화면을 HTTP 포트로 쓴다(PLAY_APP_ARCHITECTURE §3-1).
import { PlayHomeView } from '@/components/kids/PlayHomeView'
import { loadPlayHome } from './_data/home'
import { serverActionPort } from './_data/port'

export default async function KidsPage() {
  return <PlayHomeView data={await loadPlayHome(new Date())} port={serverActionPort} />
}
