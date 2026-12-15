// apps/web/src/app/api/admin/play/kid-judge/route.ts
// 아이용 판정 저장 — 관리자가 화면에서 고른 판정만 쓴다(자동 통과 없음 · 미판정 행만).
import { NextRequest, NextResponse } from 'next/server'
import { requireAdminApi } from '@/lib/auth/require-admin-api'
import { parseKidDecisions } from '@/lib/play-factory/kid-judge'
import { saveKidDecisions } from '@/lib/play-factory/kid-judge-server'

export const dynamic = 'force-dynamic'

export async function POST(request: NextRequest) {
  const admin = await requireAdminApi()
  if (admin instanceof NextResponse) return admin
  if (request.headers.get('origin') !== request.nextUrl.origin) return NextResponse.json({ error: '같은 사이트 요청만 허용합니다.' }, { status: 403 })
  let decisions
  try { decisions = parseKidDecisions(await request.json()) } catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : '요청이 올바르지 않습니다.' }, { status: 400 }) }
  try { return NextResponse.json(await saveKidDecisions(admin.id, decisions, new Date()), { headers: { 'Cache-Control': 'private, no-store' } }) } catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : '저장 실패' }, { status: 503 }) }
}
