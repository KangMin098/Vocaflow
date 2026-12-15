// apps/web/src/app/api/admin/play/dev-release/route.ts
// 개발 발행(PLAY_ADMIN_MASTER_DESIGN §4) — 운영 발행(status)은 바꾸지 않는다.
// GET ?id=<uuid>   → 개발 발행 관문·현재 표시·확인 기록(읽기만, admin·curator)
// GET ?board=1     → 이끎 꾸러미 현황판(읽기만)
// POST {id, action:'release'|'unrelease', expected_sha} → admin 만 · 같은 사이트만 · 이전 해시 조건 갱신
import { NextResponse } from 'next/server'
import { requireAdminApi } from '@/lib/auth/require-admin-api'
import { isSameSiteRequest } from '@/lib/play-factory/dev-release-action'
import { DevReleaseError, devReleaseStatus, loadDevReleaseBoard, setDevRelease } from '@/lib/play-factory/dev-release-server'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const SHA = /^[0-9a-f]{64}$/

export async function GET(request: Request): Promise<NextResponse> {
  const admin = await requireAdminApi()
  if (admin instanceof NextResponse) return admin
  const params = new URL(request.url).searchParams
  try {
    if (params.get('board') === '1') return NextResponse.json({ rows: await loadDevReleaseBoard() })
    const id = params.get('id') ?? ''
    if (!UUID.test(id)) return NextResponse.json({ error: '꾸러미 id가 필요합니다.' }, { status: 400 })
    return NextResponse.json(await devReleaseStatus(id))
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : '개발 발행 상태를 읽지 못했습니다.' }, { status: 500 })
  }
}

export async function POST(request: Request): Promise<NextResponse> {
  if (!isSameSiteRequest(request.headers.get('origin'), request.headers.get('sec-fetch-site'), request.url)) return NextResponse.json({ error: '허용되지 않은 요청입니다.' }, { status: 403 })
  const admin = await requireAdminApi()
  if (admin instanceof NextResponse) return admin
  if (admin.role !== 'admin') return NextResponse.json({ error: '개발 발행은 관리자만 합니다.' }, { status: 403 })
  let body: { id?: unknown; action?: unknown; expected_sha?: unknown }
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'JSON 형식이 아닙니다.' }, { status: 400 })
  }
  const id = String(body.id ?? '')
  const sha = String(body.expected_sha ?? '')
  if (!UUID.test(id) || !SHA.test(sha) || (body.action !== 'release' && body.action !== 'unrelease')) return NextResponse.json({ error: '꾸러미 id·동작(release·unrelease)·이전 해시가 필요합니다.' }, { status: 400 })
  try {
    return NextResponse.json(await setDevRelease(id, sha, body.action))
  } catch (e) {
    const status = e instanceof DevReleaseError ? e.status : 500
    return NextResponse.json({ error: e instanceof Error ? e.message : '처리하지 못했습니다.' }, { status })
  }
}
