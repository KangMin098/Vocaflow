// apps/web/src/app/everyen/play/offline-data/route.ts
import { guardianClient, ownedChild, UUID } from '@/app/kids/_data/profiles'
import { withPlayBearer } from '@/lib/play-api/bearer'
import { preflight } from '@/lib/play-api/handler'
import { PlayOfflineError, preparePlayOffline } from '@/app/kids/_data/offline-server'
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
const headers = { 'Cache-Control': 'private, no-store, max-age=0', 'X-Content-Type-Options': 'nosniff', Vary: 'Cookie' }
export function GET(request: Request): Promise<Response> {
  return withPlayBearer(request, () => handleGet(request))
}

export function OPTIONS(request: Request) { return preflight(request) }

async function handleGet(request: Request): Promise<Response> {
  const childId = new URL(request.url).searchParams.get('childId')
  if (!childId || !UUID.test(childId)) return Response.json({ error: 'Invalid request' }, { status: 400, headers })
  let account: Awaited<ReturnType<typeof guardianClient>>
  try { account = await guardianClient() } catch { return Response.json({ error: 'Sign in required' }, { status: 401, headers }) }
  try { await ownedChild(account.db, account.guardianId, childId) } catch { return Response.json({ error: 'Child unavailable' }, { status: 403, headers }) }
  try { return Response.json(await preparePlayOffline(childId), { headers }) }
  catch (error) { return Response.json({ error: 'Offline materials unavailable' }, { status: error instanceof PlayOfflineError ? error.status : 503, headers }) }
}
