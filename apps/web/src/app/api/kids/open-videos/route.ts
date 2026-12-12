// apps/web/src/app/api/kids/open-videos/route.ts
// Play 「열린 영상관」 목록 — GET ?childId=<uuid>. 보호자·아이 소유 확인은 loadOpenVideoLessons 가 한다.
// 응답은 아이별 개인 데이터라 공유 캐시에 남기지 않는다(private, no-store).
import { NextRequest, NextResponse } from 'next/server'
import { loadOpenVideoLessons } from '@/app/kids/_data/open-videos'
import { UUID } from '@/app/kids/_data/profiles'
import { withPlayBearer } from '@/lib/play-api/bearer'
import { preflight } from '@/lib/play-api/handler'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
const security = { 'Cache-Control': 'private, no-store, max-age=0', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer' }

async function respond(request: NextRequest) {
  const query = request.nextUrl.searchParams
  if ([...query.keys()].some(key => key !== 'childId') || query.getAll('childId').length !== 1) return NextResponse.json({ error: 'Invalid request' }, { status: 400, headers: security })
  const childId = query.get('childId')!
  if (!UUID.test(childId)) return NextResponse.json({ error: 'Invalid request' }, { status: 400, headers: security })
  const catalog = await loadOpenVideoLessons(childId)
  return NextResponse.json(catalog, { headers: security })
}

// 패드 앱은 같은 경로를 Bearer 로 부른다. 소유 확인은 그대로.
export function GET(request: NextRequest) { return withPlayBearer(request, () => respond(request)) }
export function OPTIONS(request: NextRequest) { return preflight(request) }
