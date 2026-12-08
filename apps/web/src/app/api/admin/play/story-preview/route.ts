// apps/web/src/app/api/admin/play/story-preview/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { requireAdminApi } from '@/lib/auth/require-admin-api'
import { devAdminBypass } from '@/lib/auth/dev-bypass'
import { readStoryPreview, saveStoryPreview } from '@/lib/play-factory/story-preview'
import { validateStoryReviewActor } from '@/lib/play-factory/story-review'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
const headers = { 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' }
const MAX_BODY = 32 * 1024
const keys = ['id', 'revision', 'briefHash', 'receiptHash', 'reviewSetHash', 'orientation', 'engine', 'viewport', 'scenes', 'audio', 'repeat', 'returned', 'notes']
function locator(value: Record<string, unknown>) {
  if (typeof value.id !== 'string' || !/^[a-z][a-z0-9-]{1,79}$/.test(value.id) || !Number.isInteger(value.revision) || (value.revision as number) < 1 || (value.revision as number) > 9999 || typeof value.briefHash !== 'string' || !/^[a-f0-9]{64}$/.test(value.briefHash)) throw new Error('입고 위치를 확인하세요.')
  return { id: value.id, revision: value.revision as number, briefHash: value.briefHash }
}
export async function GET(request: NextRequest) {
  const admin = await requireAdminApi()
  if (admin instanceof NextResponse) return admin
  if (devAdminBypass()) return NextResponse.json({ error: '미리보기에는 실제 로그인이 필요합니다.' }, { status: 403, headers })
  try {
    validateStoryReviewActor(admin.id)
    const query = request.nextUrl.searchParams
    if ([...query.keys()].some(key => !['id', 'revision', 'briefHash'].includes(key)) || ['id', 'revision', 'briefHash'].some(key => query.getAll(key).length !== 1) || !/^[1-9][0-9]{0,3}$/.test(query.get('revision') ?? '')) throw new Error('입고 위치를 확인하세요.')
    return NextResponse.json(await readStoryPreview(locator({ id: query.get('id'), revision: Number(query.get('revision')), briefHash: query.get('briefHash') })), { headers })
  } catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : '미리보기를 읽지 못했습니다.' }, { status: 400, headers }) }
}
async function body(request: NextRequest): Promise<Record<string, unknown>> {
  if (!request.headers.get('content-type')?.startsWith('application/json')) throw new Error('JSON 요청이 필요합니다.')
  const reader = request.body?.getReader()
  if (!reader) throw new Error('미리보기 기록이 필요합니다.')
  const chunks: Uint8Array[] = []; let size = 0
  try {
    while (true) {
      const chunk = await reader.read()
      if (chunk.done) break
      size += chunk.value.byteLength
      if (size > MAX_BODY) { await reader.cancel(); throw new Error('미리보기 기록은 32KiB 이하여야 합니다.') }
      chunks.push(chunk.value)
    }
  } finally { reader.releaseLock() }
  const value = JSON.parse(Buffer.concat(chunks).toString('utf8'))
  if (!value || typeof value !== 'object' || Array.isArray(value) || Object.keys(value).length !== keys.length || Object.keys(value).some(key => !keys.includes(key))) throw new Error('미리보기 기록 필드를 확인하세요.')
  return value
}
export async function POST(request: NextRequest) {
  const admin = await requireAdminApi()
  if (admin instanceof NextResponse) return admin
  if (devAdminBypass()) return NextResponse.json({ error: '미리보기에는 실제 로그인이 필요합니다.' }, { status: 403, headers })
  if (request.headers.get('origin') !== request.nextUrl.origin) return NextResponse.json({ error: '같은 사이트 요청만 허용됩니다.' }, { status: 403, headers })
  if (Number(request.headers.get('content-length')) > MAX_BODY) return NextResponse.json({ error: '미리보기 기록은 32KiB 이하여야 합니다.' }, { status: 413, headers })
  try {
    validateStoryReviewActor(admin.id)
    const value = await body(request)
    const input = Object.fromEntries(Object.entries(value).filter(([key]) => !['id', 'revision', 'briefHash'].includes(key)))
    return NextResponse.json(await saveStoryPreview(locator(value), input, { actorId: admin.id }), { headers })
  } catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : '미리보기를 저장하지 못했습니다.' }, { status: 400, headers }) }
}
