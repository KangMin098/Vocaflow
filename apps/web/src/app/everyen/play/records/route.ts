// apps/web/src/app/everyen/play/records/route.ts
import { guardianClient, ownedChild, UUID } from '@/app/kids/_data/profiles'
import { withPlayBearer } from '@/lib/play-api/bearer'
import { preflight } from '@/lib/play-api/handler'
import { readPlayRecordExport } from '@/app/kids/_data/record-export'
import { hasGuardianGrant } from '@/app/kids/_data/guardian-grant'
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
const headers = {
  'Cache-Control': 'private, no-store, max-age=0', 'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer', 'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'", 'Vary': 'Cookie',
}
const failure = (status: number) => Response.json({ error: '기록을 내려받지 못했어요. 다시 시도해 주세요.' }, { status, headers })
export function GET(request: Request): Promise<Response> {
  return withPlayBearer(request, () => handleGet(request))
}

export function OPTIONS(request: Request) { return preflight(request) }

async function handleGet(request: Request): Promise<Response> {
  const url = new URL(request.url), ids = url.searchParams.getAll('childId')
  if (ids.length !== 1 || !UUID.test(ids[0]) || [...url.searchParams.keys()].some(key => key !== 'childId')) return failure(400)
  let account: Awaited<ReturnType<typeof guardianClient>>
  try { account = await guardianClient() } catch { return failure(401) }
  try { await ownedChild(account.db, account.guardianId, ids[0]) } catch { return failure(403) }
  // 학습 기록 내려받기는 보호자 재확인 권한이 있을 때만(R64 검수 01).
  if (!(await hasGuardianGrant(account.guardianId))) return Response.json({ error: 'guardian_grant_required' }, { status: 403, headers })
  try {
    const document = await readPlayRecordExport(account.db, account.guardianId, ids[0], new Date().toISOString(), request.signal)
    return Response.json(document, { headers: { ...headers, 'Content-Disposition': 'attachment; filename="everyen-play-records.json"' } })
  } catch { return failure(503) }
}
