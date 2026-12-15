// apps/web/src/app/api/admin/play/stem-unit/route.ts
// 탐험 유닛 편집 저장 — 걸음 영어·보호자 칸만. 저장 키(play_stem_unit)가 없으면 드라이런(쓰기 없음).
import { NextRequest, NextResponse } from 'next/server'
import { requireAdminApi } from '@/lib/auth/require-admin-api'
import { parseUnitEdit } from '@/lib/play-factory/stem'
import { saveStemUnitEdit } from '@/lib/play-factory/stem-units-server'

export const dynamic = 'force-dynamic'

export async function POST(request: NextRequest) {
  const admin = await requireAdminApi()
  if (admin instanceof NextResponse) return admin
  if (request.headers.get('origin') !== request.nextUrl.origin) return NextResponse.json({ error: '같은 사이트 요청만 허용합니다.' }, { status: 403 })
  let parsed
  try { parsed = parseUnitEdit(await request.json()) } catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : '요청이 올바르지 않습니다.' }, { status: 400 }) }
  try {
    const r = await saveStemUnitEdit(parsed.id, parsed.baseRevision, parsed.edit, admin.id)
    const code = r.status === 'not_found' ? 404 : r.status === 'conflict' ? 409 : 200
    return NextResponse.json(r, { status: code, headers: { 'Cache-Control': 'private, no-store' } })
  } catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : '저장 실패' }, { status: 503 }) }
}
