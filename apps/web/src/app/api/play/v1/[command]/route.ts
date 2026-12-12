// apps/web/src/app/api/play/v1/[command]/route.ts
// 패드 앱의 동작 입구: POST /api/play/v1/<PlayCommands 이름> { args } — 웹의 서버 액션과 같은 함수를 부른다.
import { serverActionPort } from '@/app/kids/_data/port'
import { handleCommand, preflight } from '@/lib/play-api/handler'
import { playApiDeps } from '../_deps'

export const dynamic = 'force-dynamic'

export async function POST(request: Request, { params }: { params: { command: string } }) {
  return handleCommand(request, params.command, serverActionPort, playApiDeps)
}

export function OPTIONS(request: Request) { return preflight(request) }
