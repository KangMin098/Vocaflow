// apps/web/src/app/api/admin/play/story-publication/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { requireAdminApi } from '@/lib/auth/require-admin-api'
import { devAdminBypass } from '@/lib/auth/dev-bypass'
import { validateStoryReviewActor } from '@/lib/play-factory/story-review'
import { publishStory, readStoryPublication, withdrawStory } from '@/lib/play-factory/story-publication'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
const headers = { 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' }
const limit = 16 * 1024
function locator(value: Record<string, unknown>) {
  if (typeof value.id !== 'string' || !/^[a-z][a-z0-9-]{1,79}$/.test(value.id) || !Number.isInteger(value.revision) || (value.revision as number) < 1 || (value.revision as number) > 9999 || typeof value.briefHash !== 'string' || !/^[a-f0-9]{64}$/.test(value.briefHash)) throw new Error('이야기 개정 위치를 확인하세요.')
  return { id: value.id, revision: value.revision as number, briefHash: value.briefHash }
}
export async function GET(request: NextRequest) {
  const actor = await requireAdminApi()
  if (actor instanceof NextResponse) return actor
  if (devAdminBypass()) return NextResponse.json({ error: '발행 관문에는 실제 로그인이 필요합니다.' }, { status: 403, headers })
  try {
    validateStoryReviewActor(actor.id)
    const query = request.nextUrl.searchParams
    if ([...query.keys()].some(key => !['id', 'revision', 'briefHash'].includes(key)) || ['id', 'revision', 'briefHash'].some(key => query.getAll(key).length !== 1) || !/^[1-9][0-9]{0,3}$/.test(query.get('revision') ?? '')) throw new Error('이야기 개정 위치를 확인하세요.')
    return NextResponse.json(await readStoryPublication(locator({ id: query.get('id'), revision: Number(query.get('revision')), briefHash: query.get('briefHash') })), { headers })
  } catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : '발행 관문을 읽지 못했습니다.' }, { status: 400, headers }) }
}
async function jsonBody(request: NextRequest) {
  if (!request.headers.get('content-type')?.startsWith('application/json')) throw new Error('JSON 요청이 필요합니다.')
  const reader = request.body?.getReader()
  if (!reader) throw new Error('발행 요청이 필요합니다.')
  const chunks: Uint8Array[] = []; let size = 0
  try {
    while (true) { const part = await reader.read(); if (part.done) break; size += part.value.byteLength; if (size > limit) { await reader.cancel(); throw new Error('발행 요청은 16KiB 이하여야 합니다.') } chunks.push(part.value) }
  } finally { reader.releaseLock() }
  const value = JSON.parse(Buffer.concat(chunks).toString('utf8'))
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('발행 요청 필드를 확인하세요.')
  const keys = value.action === 'publish' ? ['action', 'id', 'revision', 'briefHash', 'receiptHash', 'reviewSetHash', 'previewHashes'] : value.action === 'withdraw' ? ['action', 'id', 'revision', 'briefHash', 'publicationHash', 'reason'] : []
  if (!keys.length || Object.keys(value).length !== keys.length || Object.keys(value).some(key => !keys.includes(key))) throw new Error('발행 요청 필드를 확인하세요.')
  return value as Record<string, unknown>
}
export async function POST(request: NextRequest) {
  const actor = await requireAdminApi()
  if (actor instanceof NextResponse) return actor
  if (devAdminBypass()) return NextResponse.json({ error: '발행에는 실제 로그인이 필요합니다.' }, { status: 403, headers })
  if (request.headers.get('origin') !== request.nextUrl.origin) return NextResponse.json({ error: '같은 사이트 요청만 허용합니다.' }, { status: 403, headers })
  if (Number(request.headers.get('content-length')) > limit) return NextResponse.json({ error: '발행 요청은 16KiB 이하여야 합니다.' }, { status: 413, headers })
  try {
    validateStoryReviewActor(actor.id)
    const value = await jsonBody(request), location = locator(value)
    const result = value.action === 'publish'
      ? await publishStory(location, { receiptHash: value.receiptHash, reviewSetHash: value.reviewSetHash, previewHashes: value.previewHashes }, { actorId: actor.id })
      : await withdrawStory(location, { publicationHash: value.publicationHash, reason: value.reason }, { actorId: actor.id })
    return NextResponse.json(result, { headers })
  } catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : '발행 상태를 바꾸지 못했습니다.' }, { status: 400, headers }) }
}
