// apps/web/src/app/api/admin/play/story-assets/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { requireAdminApi } from '@/lib/auth/require-admin-api'
import { devAdminBypass } from '@/lib/auth/dev-bypass'
import { prepareStoryProductionRequest } from '@/lib/play-factory/server'
import { validateStoryProductionRequest } from '@/lib/play-factory/story-request'
import { intakePlayStoryAssets } from '@/lib/play-factory/story-assets'
import { recordPlayStoryProducer, validateStoryReviewActor } from '@/lib/play-factory/story-review'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
const MAX_BODY = 30 * 1024 * 1024
const headers = { 'Cache-Control': 'private, no-store' }
/** Bound the actual stream too: a missing Content-Length is not an unlimited upload. */
async function multipart(request: NextRequest) {
  if (!request.headers.get('content-type')?.startsWith('multipart/form-data;')) throw new Error('multipart 자산 요청이 필요합니다.')
  const reader = request.body?.getReader()
  if (!reader) throw new Error('자산 파일이 필요합니다.')
  const chunks: Uint8Array[] = []; let size = 0
  try {
    while (true) {
      const part = await reader.read()
      if (part.done) break
      size += part.value.byteLength
      if (size > MAX_BODY) { await reader.cancel(); throw new Error('자산 요청은 30MiB 이하여야 합니다.') }
      chunks.push(part.value)
    }
  } finally { reader.releaseLock() }
  return new Response(Buffer.concat(chunks), { headers: { 'Content-Type': request.headers.get('content-type')! } }).formData()
}
function jsonField(form: FormData, key: string) {
  const value = form.get(key)
  if (typeof value !== 'string' || value.length > 100_000) throw new Error('제작 요청·메타데이터 JSON을 확인하세요.')
  return JSON.parse(value)
}
async function asset(form: FormData, key: string, limit: number) {
  const value = form.get(key)
  if (!value || typeof value === 'string' || !value.size || value.size > limit) throw new Error('필수 자산 파일과 크기를 확인하세요.')
  return new Uint8Array(await value.arrayBuffer())
}
export async function POST(request: NextRequest) {
  const admin = await requireAdminApi()
  if (admin instanceof NextResponse) return admin
  if (devAdminBypass()) return NextResponse.json({ error: '제작자 기록에는 실제 로그인이 필요합니다.' }, { status: 403, headers })
  if (request.headers.get('origin') !== request.nextUrl.origin) return NextResponse.json({ error: '같은 사이트 요청만 허용합니다.' }, { status: 403, headers })
  if (Number(request.headers.get('content-length')) > MAX_BODY) return NextResponse.json({ error: '자산 요청은 30MiB 이하여야 합니다.' }, { status: 413, headers })
  try {
    validateStoryReviewActor(admin.id)
    const form = await multipart(request)
    const expected = ['request', 'metadata', 'image', 'audio-1', 'audio-2', 'audio-3', 'audio-4']
    if ([...form.keys()].some(key => !expected.includes(key)) || expected.some(key => form.getAll(key).length !== 1)) throw new Error('제작 요청·메타데이터·그림 하나·음성 네 개가 각각 필요합니다.')
    const canonical = validateStoryProductionRequest(jsonField(form, 'request'))
    await prepareStoryProductionRequest(canonical.brief)
    const metadata = jsonField(form, 'metadata')
    if (!metadata || !Array.isArray(metadata.audio) || metadata.audio.length !== 4 || !metadata.image) throw new Error('네 장면의 제작 메타데이터가 필요합니다.')
    const result = await intakePlayStoryAssets({
      request: canonical,
      image: { bytes: await asset(form, 'image', 12 * 1024 * 1024), provenance: metadata.image.provenance, source: metadata.image.source },
      audio: await Promise.all(canonical.scenes.map(async (_, index) => ({ sceneId: metadata.audio[index]?.sceneId, transcript: metadata.audio[index]?.transcript, voice: metadata.audio[index]?.voice, bytes: await asset(form, `audio-${index + 1}`, 4 * 1024 * 1024) }))),
    })
    await recordPlayStoryProducer({ id: canonical.brief.id, revision: canonical.brief.revision, briefHash: canonical.brief_sha256 }, admin.id)
    return NextResponse.json(result, { headers })
  } catch (error) { return NextResponse.json({ error: error instanceof Error ? error.message : '자산을 입고하지 못했습니다.' }, { status: 400, headers }) }
}
