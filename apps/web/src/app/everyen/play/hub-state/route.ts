// apps/web/src/app/everyen/play/hub-state/route.ts
// 성장 허브 놀이 상태(꾸미기·쓴 금화·받은 선물·본 축하)를 아이 한 명당 한 줄로 읽고 쓴다 — 기기 간 이어 하기.
// 보호자 본인 아이만(ownedChild + RLS). 쓰기는 낙관적 동시성: expectedRevision 이 서버와 다르면 409 와 서버 상태를 돌려준다.
import { guardianClient, ownedChild, UUID } from '@/app/kids/_data/profiles'
import { withPlayBearer } from '@/lib/play-api/bearer'
import { preflight } from '@/lib/play-api/handler'
import { validHubState } from '@/lib/play-content/hub-sync'
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
const headers = { 'Cache-Control': 'private, no-store, max-age=0', 'X-Content-Type-Options': 'nosniff', Vary: 'Cookie' }
const LIMIT = 131072
const failure = (status: number) => Response.json({ error: 'Play hub state unavailable' }, { status, headers })

export function GET(request: Request): Promise<Response> {
  return withPlayBearer(request, () => handleGet(request))
}
export function PUT(request: Request): Promise<Response> {
  return withPlayBearer(request, bearer => handlePut(request, bearer))
}
export function OPTIONS(request: Request) { return preflight(request) }

type Account = Awaited<ReturnType<typeof guardianClient>>
type Row = { state: Record<string, string>; revision: number }

async function owner(childId: string): Promise<Account | number> {
  let account: Account
  try { account = await guardianClient() } catch { return 401 }
  try { await ownedChild(account.db, account.guardianId, childId) } catch { return 403 }
  return account
}

async function readRow(account: Account, childId: string): Promise<Row> {
  const { data, error } = await account.db.from('kids_play_hub_state').select('state, revision').eq('child_id', childId).maybeSingle()
  if (error) throw error
  return data ? { state: validHubState(data.state) ? data.state : {}, revision: data.revision } : { state: {}, revision: 0 }
}

async function handleGet(request: Request): Promise<Response> {
  const url = new URL(request.url), ids = url.searchParams.getAll('childId')
  if (ids.length !== 1 || !UUID.test(ids[0]) || [...url.searchParams.keys()].some(key => key !== 'childId')) return failure(400)
  const account = await owner(ids[0])
  if (typeof account === 'number') return failure(account)
  try { return Response.json(await readRow(account, ids[0]), { headers }) } catch { return failure(503) }
}

async function readBody(request: Request): Promise<unknown> {
  const reader = request.body?.getReader()
  if (!reader) throw new Error('empty')
  const chunks: Uint8Array[] = []; let length = 0
  while (true) {
    const item = await reader.read()
    if (item.done) break
    length += item.value.byteLength
    if (length > LIMIT) { await reader.cancel(); throw new RangeError('too large') }
    chunks.push(item.value)
  }
  const bytes = new Uint8Array(length); let offset = 0
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length }
  return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes))
}

async function handlePut(request: Request, bearer: boolean): Promise<Response> {
  // 쿠키 경로만 출처 검사(교차 사이트 위조 방지). 패드 앱 Bearer 는 토큰 없이는 위조할 수 없다.
  if (!bearer && (request.headers.get('origin') !== new URL(request.url).origin || request.headers.get('sec-fetch-site') === 'cross-site')) return failure(403)
  if (request.headers.get('content-type')?.split(';')[0].trim() !== 'application/json') return failure(415)
  if (Number(request.headers.get('content-length')) > LIMIT) return failure(413)
  let input: unknown
  try { input = await readBody(request) } catch (error) { return failure(error instanceof RangeError ? 413 : 400) }
  if (typeof input !== 'object' || input === null) return failure(400)
  const { childId, expectedRevision, state } = input as Record<string, unknown>
  if (typeof childId !== 'string' || !UUID.test(childId) || !Number.isInteger(expectedRevision) || (expectedRevision as number) < 0 || !validHubState(state)) return failure(400)
  const account = await owner(childId)
  if (typeof account === 'number') return failure(account)
  const expected = expectedRevision as number
  try {
    if (expected === 0) {
      const { error } = await account.db.from('kids_play_hub_state').insert({ child_id: childId, guardian_id: account.guardianId, state, revision: 1 })
      if (!error) return Response.json({ revision: 1 }, { headers })
      if (error.code !== '23505') throw error
    } else {
      const { data, error } = await account.db.from('kids_play_hub_state').update({ state, revision: expected + 1 }).eq('child_id', childId).eq('revision', expected).select('revision')
      if (error) throw error
      if (data && data.length === 1) return Response.json({ revision: data[0].revision }, { headers })
    }
    return Response.json({ conflict: true, ...await readRow(account, childId) }, { status: 409, headers })
  } catch { return failure(503) }
}
