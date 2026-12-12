// apps/web/src/app/api/admin/play/story-review/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { requireAdminApi } from '@/lib/auth/require-admin-api'
import { devAdminBypass } from '@/lib/auth/dev-bypass'
import { readPlayStoryAssetFile, type PlayStoryAssetLocator } from '@/lib/play-factory/story-assets'
import { readStoryReview, submitStoryReview, validateStoryReviewActor } from '@/lib/play-factory/story-review'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
const headers = { 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' }
const MAX_BODY = 64 * 1024
function locator(value: Record<string, unknown>): PlayStoryAssetLocator {
  if (typeof value.id !== 'string' || !/^[a-z][a-z0-9-]{1,79}$/.test(value.id) || !Number.isInteger(value.revision) || (value.revision as number) < 1 || (value.revision as number) > 9999 || typeof value.briefHash !== 'string' || !/^[a-f0-9]{64}$/.test(value.briefHash)) throw new Error('입고 위치를 확인하세요.')
  return { id: value.id, revision: value.revision as number, briefHash: value.briefHash }
}
/** One byte range only; inspect the complete immutable asset before selecting bytes. */
function mediaResponse(bytes: Uint8Array, contentType: string, range: string | null) {
  const length = bytes.byteLength
  const mediaHeaders = { ...headers, 'Content-Type': contentType, 'Content-Disposition': 'inline', 'Accept-Ranges': 'bytes' }
  if (range === null) return new NextResponse(Uint8Array.from(bytes).buffer, { headers: { ...mediaHeaders, 'Content-Length': String(length) } })
  const match = /^bytes=(\d*)-(\d*)$/.exec(range)
  const invalid = () => new NextResponse(null, { status: 416, headers: { ...mediaHeaders, 'Content-Range': `bytes */${length}`, 'Content-Length': '0' } })
  if (!match || (!match[1] && !match[2]) || length === 0) return invalid()
  const size = BigInt(length)
  let start: bigint, end: bigint
  if (!match[1]) {
    const suffix = BigInt(match[2])
    if (suffix === BigInt(0)) return invalid()
    start = suffix >= size ? BigInt(0) : size - suffix
    end = size - BigInt(1)
  } else {
    start = BigInt(match[1]); end = match[2] ? BigInt(match[2]) : size - BigInt(1)
    if (start >= size || end < start) return invalid()
    if (end >= size) end = size - BigInt(1)
  }
  const first = Number(start), last = Number(end), selected = bytes.subarray(first, last + 1)
  return new NextResponse(Uint8Array.from(selected).buffer, { status: 206, headers: { ...mediaHeaders, 'Content-Range': `bytes ${first}-${last}/${length}`, 'Content-Length': String(selected.byteLength) } })
}
export async function GET(request: NextRequest) {
  const admin = await requireAdminApi()
  if (admin instanceof NextResponse) return admin
  if (devAdminBypass()) return NextResponse.json({ error: '검수에는 실제 로그인이 필요합니다.' }, { status: 403, headers })
  try {
    validateStoryReviewActor(admin.id)
    const query = request.nextUrl.searchParams
    if ([...query.keys()].some(key => !['id', 'revision', 'briefHash', 'file'].includes(key)) || ['id', 'revision', 'briefHash'].some(key => query.getAll(key).length !== 1) || query.getAll('file').length > 1 || !/^[1-9][0-9]{0,3}$/.test(query.get('revision') ?? '')) throw new Error('입고 위치를 확인하세요.')
    const location = locator({ id: query.get('id'), revision: Number(query.get('revision')), briefHash: query.get('briefHash') })
    const file = query.get('file')
    if (file !== null) {
      if (!['image', 'scene-1', 'scene-2', 'scene-3', 'scene-4'].includes(file)) throw new Error('허용하지 않는 파일입니다.')
      const asset = await readPlayStoryAssetFile({ ...location, file: file as 'image' | 'scene-1' | 'scene-2' | 'scene-3' | 'scene-4' })
      return mediaResponse(asset.bytes, asset.contentType, request.method === 'GET' ? request.headers.get('range') : null)
    }
    return NextResponse.json(await readStoryReview(location), { headers })
  } catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : '검수 자료를 읽지 못했습니다.' }, { status: 400, headers }) }
}
export async function HEAD(request: NextRequest) {
  const response = await GET(request)
  return new NextResponse(null, { status: response.status, headers: response.headers })
}
async function body(request: NextRequest): Promise<Record<string, unknown>> {
  if (!request.headers.get('content-type')?.startsWith('application/json')) throw new Error('JSON 요청이 필요합니다.')
  const reader = request.body?.getReader()
  if (!reader) throw new Error('검수 요청이 필요합니다.')
  const chunks: Uint8Array[] = []; let size = 0
  try {
    while (true) {
      const chunk = await reader.read()
      if (chunk.done) break
      size += chunk.value.byteLength
      if (size > MAX_BODY) { await reader.cancel(); throw new Error('검수 요청은 64KiB 이하여야 합니다.') }
      chunks.push(chunk.value)
    }
  } finally { reader.releaseLock() }
  const value = JSON.parse(Buffer.concat(chunks).toString('utf8'))
  const keys = ['id', 'revision', 'briefHash', 'receiptHash', 'model', 'checks', 'notes']
  if (!value || typeof value !== 'object' || Array.isArray(value) || Object.keys(value).length !== keys.length || Object.keys(value).some(key => !keys.includes(key))) throw new Error('검수 요청 필드를 확인하세요.')
  return value
}
export async function POST(request: NextRequest) {
  const admin = await requireAdminApi()
  if (admin instanceof NextResponse) return admin
  if (devAdminBypass()) return NextResponse.json({ error: '검수에는 실제 로그인이 필요합니다.' }, { status: 403, headers })
  if (request.headers.get('origin') !== request.nextUrl.origin) return NextResponse.json({ error: '같은 사이트 요청만 허용됩니다.' }, { status: 403, headers })
  if (Number(request.headers.get('content-length')) > MAX_BODY) return NextResponse.json({ error: '검수 요청은 64KiB 이하여야 합니다.' }, { status: 413, headers })
  try {
    validateStoryReviewActor(admin.id)
    const value = await body(request), location = locator(value)
    const result = await submitStoryReview(location, { receiptHash: value.receiptHash, model: value.model, checks: value.checks, notes: value.notes }, { actorId: admin.id })
    return NextResponse.json(result, { headers })
  } catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : '검수 기록을 저장하지 못했습니다.' }, { status: 400, headers }) }
}
