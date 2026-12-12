// apps/web/src/app/api/kids/story-media/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { authorizePlayStories } from '@/app/kids/_data/published-stories'
import { UUID } from '@/app/kids/_data/profiles'
import { withPlayBearer } from '@/lib/play-api/bearer'
import { preflight } from '@/lib/play-api/handler'
import { readPublishedStoryMedia } from '@/lib/play-factory/story-publication'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
const security = { 'Cache-Control': 'private, no-store, max-age=0', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer' }
const failure = (status: number) => NextResponse.json({ error: 'Story media unavailable' }, { status, headers: security })

/** Validate the complete current publication before honoring a single native audio byte range. */
function mediaResponse(bytes: Uint8Array, contentType: string, range: string | null, head: boolean) {
  const length = bytes.byteLength
  const headers = { ...security, 'Content-Type': contentType, 'Content-Disposition': 'inline', 'Accept-Ranges': 'bytes' }
  const invalid = () => new NextResponse(null, { status: 416, headers: { ...headers, 'Content-Range': `bytes */${length}`, 'Content-Length': '0' } })
  if (range === null || head) return new NextResponse(head ? null : Uint8Array.from(bytes).buffer, { headers: { ...headers, 'Content-Length': String(length) } })
  const match = /^bytes=(\d*)-(\d*)$/.exec(range)
  if (!match || (!match[1] && !match[2]) || length === 0) return invalid()
  const size = BigInt(length)
  let start: bigint, end: bigint
  if (!match[1]) {
    const suffix = BigInt(match[2]); if (suffix === BigInt(0)) return invalid()
    start = suffix >= size ? BigInt(0) : size - suffix; end = size - BigInt(1)
  } else {
    start = BigInt(match[1]); end = match[2] ? BigInt(match[2]) : size - BigInt(1)
    if (start >= size || end < start) return invalid()
    if (end >= size) end = size - BigInt(1)
  }
  const first = Number(start), last = Number(end), selected = bytes.subarray(first, last + 1)
  return new NextResponse(Uint8Array.from(selected).buffer, { status: 206, headers: { ...headers, 'Content-Range': `bytes ${first}-${last}/${length}`, 'Content-Length': String(selected.byteLength) } })
}

async function respond(request: NextRequest, head: boolean) {
  const query = request.nextUrl.searchParams, keys = ['childId', 'id', 'revision', 'publicationHash', 'file']
  if ([...query.keys()].some(key => !keys.includes(key)) || keys.some(key => query.getAll(key).length !== 1)) return failure(400)
  const childId = query.get('childId')!, id = query.get('id')!, revision = query.get('revision')!, publicationHash = query.get('publicationHash')!, file = query.get('file')!
  if (!UUID.test(childId) || !/^[a-z][a-z0-9-]{1,79}$/.test(id) || !/^[1-9][0-9]{0,3}$/.test(revision) || !/^[a-f0-9]{64}$/.test(publicationHash) || !['image', 'scene-1', 'scene-2', 'scene-3', 'scene-4'].includes(file)) return failure(400)
  try { await authorizePlayStories(childId) } catch { return failure(403) }
  try {
    const media = await readPublishedStoryMedia({ id, revision: Number(revision), publicationHash, file: file as 'image' | 'scene-1' | 'scene-2' | 'scene-3' | 'scene-4' })
    return mediaResponse(media.bytes, media.contentType, head ? null : request.headers.get('range'), head)
  } catch { return failure(404) }
}
// 패드 앱은 같은 경로를 Bearer 로 받아 그림·소리를 앱 안 임시 주소(blob)로 바꿔 쓴다. 소유·발행 확인은 그대로.
export function GET(request: NextRequest) { return withPlayBearer(request, () => respond(request, false)) }
export function OPTIONS(request: NextRequest) { return preflight(request) }
export async function HEAD(request: NextRequest) {
  const result = await withPlayBearer(request, () => respond(request, true))
  return new NextResponse(null, { status: result.status, headers: result.headers })
}
