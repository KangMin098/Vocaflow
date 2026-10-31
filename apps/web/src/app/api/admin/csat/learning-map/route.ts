// apps/web/src/app/api/admin/csat/learning-map/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { requireAdminApi } from '@/lib/auth/require-admin-api'
import { createAdminClient } from '@/lib/supabase/admin'
import { readManagement, readRelease, runMapCommand } from '@/lib/csat/map/management/server'

export const dynamic = 'force-dynamic'
export async function GET(request: NextRequest) {
  const user = await requireAdminApi(); if (user instanceof NextResponse) return user
  const release = request.nextUrl.searchParams.get('release')
  if (release && !/^[0-9a-f-]{36}$/i.test(release)) return NextResponse.json({error:'적용판 식별자를 확인해 주세요.'},{status:400})
  try { return NextResponse.json(release ? {release:await readRelease(createAdminClient(),release)} : await readManagement(createAdminClient()),{headers:{'Cache-Control':'private, no-store'}}) }
  catch { return NextResponse.json({error:'학습지도 데이터를 읽지 못했습니다.'},{status:503}) }
}
export async function POST(request: NextRequest) {
  const user = await requireAdminApi(); if (user instanceof NextResponse) return user
  if (user.role !== 'admin') return NextResponse.json({error:'개정·적용은 관리자만 할 수 있습니다.'},{status:403})
  if (request.headers.get('origin') !== request.nextUrl.origin) return NextResponse.json({error:'요청 출처를 확인할 수 없습니다.'},{status:403})
  if (Number(request.headers.get('content-length') ?? 0) > 1100000) return NextResponse.json({error:'요청이 너무 큽니다.'},{status:413})
  try {
    const raw = await request.text(); if (raw.length > 1000000) return NextResponse.json({error:'요청이 너무 큽니다.'},{status:413})
    const body: unknown = JSON.parse(raw)
    if (!body || typeof body !== 'object' || !('action' in body) || !('input' in body) || typeof body.input !== 'object' || !body.input || Array.isArray(body.input)) return NextResponse.json({error:'작업 형식이 올바르지 않습니다.'},{status:400})
    const result = await runMapCommand(createAdminClient(),user.id,String(body.action),body.input as Record<string,unknown>)
    return NextResponse.json({result},{headers:{'Cache-Control':'private, no-store'}})
  } catch(e) { const status=e instanceof Error && 'status' in e && [409,503].includes(Number(e.status)) ? Number(e.status) : 400;return NextResponse.json({error:e instanceof Error ? e.message : '작업에 실패했습니다.'},{status}) }
}
