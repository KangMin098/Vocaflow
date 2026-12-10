// apps/web/src/app/everyen/play/offline-sync/route.ts
import { guardianClient, ownedChild, UUID } from '@/app/kids/_data/profiles'
import { PlayOfflineError, syncPlayOffline } from '@/app/kids/_data/offline-server'
import { withPlayBearer } from '@/lib/play-api/bearer'
import { preflight } from '@/lib/play-api/handler'
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
const headers = { 'Cache-Control': 'private, no-store, max-age=0', 'X-Content-Type-Options': 'nosniff', Vary: 'Cookie' }
export function POST(request: Request): Promise<Response> {
  return withPlayBearer(request, bearer => handlePost(request, bearer))
}

export function OPTIONS(request: Request) { return preflight(request) }

async function handlePost(request: Request, bearer: boolean): Promise<Response> {
  const failure = (status: number) => Response.json({ error: 'Offline synchronization unavailable' }, { status, headers })
  // 쿠키 경로만 출처 검사(교차 사이트 위조 방지). 패드 앱 Bearer 는 토큰 없이는 위조할 수 없다.
  if (!bearer && (request.headers.get('origin') !== new URL(request.url).origin || request.headers.get('sec-fetch-site') === 'cross-site')) return failure(403)
  if (request.headers.get('content-type')?.split(';')[0].trim() !== 'application/json') return failure(415)
  const limit = 16384
  if (Number(request.headers.get('content-length')) > limit) return failure(413)
  let input
  try {
    const reader = request.body?.getReader()
    if (!reader) return failure(400)
    const chunks: Uint8Array[] = []; let length = 0
    while (true) {
      const item = await reader.read()
      if (item.done) break
      length += item.value.byteLength
      if (length > limit) { await reader.cancel(); return failure(413) }
      chunks.push(item.value)
    }
    const bytes = new Uint8Array(length); let offset = 0
    for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length }
    input = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes))
  } catch { return failure(400) }
  if (!input || typeof input.childId !== 'string' || !UUID.test(input.childId) || typeof input.guardianId !== 'string' || !UUID.test(input.guardianId)) return failure(400)
  let account: Awaited<ReturnType<typeof guardianClient>>
  try { account = await guardianClient() } catch { return failure(401) }
  if (account.guardianId !== input.guardianId) return failure(403)
  try { await ownedChild(account.db, account.guardianId, input.childId) } catch { return failure(403) }
  try { return Response.json(await syncPlayOffline(input), { headers }) }
  catch (error) { return failure(error instanceof PlayOfflineError ? error.status : 503) }
}
