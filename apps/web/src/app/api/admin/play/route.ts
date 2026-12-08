// apps/web/src/app/api/admin/play/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { requireAdminApi } from '@/lib/auth/require-admin-api'
import { factoryAction, listFactoryDrafts, prepareFactoryMediaRequests, prepareStoryProductionRequest, runPlayQualityGates } from '@/lib/play-factory/server'
export const dynamic = 'force-dynamic'
export async function GET() {
  const admin = await requireAdminApi()
  if (admin instanceof NextResponse) return admin
  try { return NextResponse.json({ drafts: await listFactoryDrafts() }) } catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : '조회 실패' }, { status: 503 }) }
}
export async function POST(request: NextRequest) {
  const admin = await requireAdminApi()
  if (admin instanceof NextResponse) return admin
  if (request.headers.get('origin') !== request.nextUrl.origin) return NextResponse.json({ error: '같은 사이트 요청만 허용합니다.' }, { status: 403 })
  if (Number(request.headers.get('content-length')) > 500_000) return NextResponse.json({ error: '명세가 너무 큽니다.' }, { status: 413 })
  try {
    const text = await request.text()
    if (text.length > 500_000) return NextResponse.json({ error: '명세가 너무 큽니다.' }, { status: 413 })
    const input = JSON.parse(text) as Record<string, unknown>
    if (input.action === 'story_request') return NextResponse.json({ request: await prepareStoryProductionRequest(input.brief), note: '제작 요청입니다. 파일 생성·저장·검수·발행 완료가 아닙니다.' }, { headers: { 'Cache-Control': 'private, no-store' } })
    if (input.action === 'gates') return NextResponse.json({ rows: await runPlayQualityGates(typeof input.id === 'string' ? input.id : undefined) })
    if (input.action === 'media_requests') return NextResponse.json({ requests: await prepareFactoryMediaRequests(input.spec), note: '생성 요청입니다. 파일 생성·검수 완료가 아닙니다.' })
    return NextResponse.json({ draft: await factoryAction(admin.id, input) })
  } catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : '처리하지 못했습니다.' }, { status: 400 }) }
}
