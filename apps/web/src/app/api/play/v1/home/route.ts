// apps/web/src/app/api/play/v1/home/route.ts
// 패드 앱 홈 스냅샷: 웹 /kids 와 같은 loadPlayHome 결과(함수 없는 JSON).
import { loadPlayHome } from '@/app/kids/_data/home'
import { handleSnapshot, preflight } from '@/lib/play-api/handler'
import { playApiDeps } from '../_deps'

export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  return handleSnapshot(request, playApiDeps, () => loadPlayHome(new Date()))
}

export function OPTIONS(request: Request) { return preflight(request) }
