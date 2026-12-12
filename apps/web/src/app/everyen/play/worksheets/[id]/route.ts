// apps/web/src/app/everyen/play/worksheets/[id]/route.ts
import { guardianClient, ownedChild, UUID } from '@/app/kids/_data/profiles'
import { readPlayWorksheet } from '@/app/kids/_data/worksheets-server'
export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
const security = {
  'Cache-Control': 'private, no-store, max-age=0',
  'Content-Security-Policy': "sandbox allow-same-origin allow-modals; default-src 'none'; script-src 'none'; img-src 'self'; style-src 'unsafe-inline'; form-action 'none'; base-uri 'none'; object-src 'none'; frame-ancestors 'self'",
  'X-Frame-Options': 'SAMEORIGIN', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer',
}
const failure = (status: number) => Response.json({ error: 'Worksheet unavailable' }, { status, headers: security })
export async function GET(request: Request, context: { params: { id: string } }): Promise<Response> {
  const url = new URL(request.url), childId = url.searchParams.get('childId'), download = url.searchParams.get('download')
  if (!childId || !UUID.test(childId) || (download !== null && download !== '1')) return failure(400)
  let account: Awaited<ReturnType<typeof guardianClient>>
  try { account = await guardianClient() } catch { return failure(401) }
  try { await ownedChild(account.db, account.guardianId, childId) } catch { return failure(403) }
  try {
    const document = await readPlayWorksheet(childId, context.params.id)
    if (!document) return failure(404)
    return new Response(document.html, { headers: { ...security, 'Content-Type': 'text/html; charset=utf-8', 'Content-Disposition': `${download === '1' ? 'attachment' : 'inline'}; filename="${document.summary.id}.html"` } })
  } catch { return failure(503) }
}
