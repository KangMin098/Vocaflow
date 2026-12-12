// apps/web/src/app/api/play/v1/complete/route.ts
// 패드 앱 완료 스냅샷: 웹 /kids/complete 와 같은 loadPlayComplete 결과.
import { loadPlayComplete } from '@/app/kids/_data/complete-view'
import { handleSnapshot, preflight } from '@/lib/play-api/handler'
import { playApiDeps } from '../_deps'

export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  return handleSnapshot(request, playApiDeps, () => loadPlayComplete())
}

export function OPTIONS(request: Request) { return preflight(request) }
