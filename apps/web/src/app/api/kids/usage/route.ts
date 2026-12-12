// apps/web/src/app/api/kids/usage/route.ts
import { NextResponse } from 'next/server'
import { beginKidsUsage, recordKidsUsage } from '@/app/kids/_data/rewards-actions'
import { UUID } from '@/app/kids/_data/profiles'
import { withPlayBearer } from '@/lib/play-api/bearer'
import { preflight } from '@/lib/play-api/handler'

const MAX_BYTES = 4096
const headers = { 'Cache-Control': 'no-store' }
const failure = (status: 400 | 403) => NextResponse.json({ error: 'Usage request unavailable' }, { status, headers })

async function boundedJson(request: Request): Promise<unknown> {
  const declared = request.headers.get('content-length')
  if (declared !== null && (!/^\d+$/.test(declared) || Number(declared) > MAX_BYTES)) throw new Error('Invalid length')
  const reader = request.body?.getReader()
  if (!reader) throw new Error('Body required')
  const chunks: Uint8Array[] = []
  let size = 0
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      size += value.byteLength
      if (size > MAX_BYTES) { await reader.cancel(); throw new Error('Body too large') }
      chunks.push(value)
    }
  } finally { reader.releaseLock() }
  const bytes = new Uint8Array(size)
  let offset = 0
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength }
  return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes))
}

/** Plain POST transport avoids RSC reconciliation for background usage heartbeats. */
export function POST(request: Request) {
  return withPlayBearer(request, bearer => handleUsage(request, bearer))
}

export function OPTIONS(request: Request) { return preflight(request) }

async function handleUsage(request: Request, bearer: boolean) {
  if (!bearer && request.headers.get('origin') !== new URL(request.url).origin) return failure(403)
  if (request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') return failure(400)
  let body: Record<string, unknown>
  try {
    const value = await boundedJson(request)
    if (!value || typeof value !== 'object' || Array.isArray(value)) return failure(400)
    body = value as Record<string, unknown>
    const expected = body.operation === 'begin' ? 'childId,operation,sessionId' : body.operation === 'tick' ? 'active,childId,operation,sequence,sessionId' : null
    if (!expected || Object.keys(body).sort().join(',') !== expected || typeof body.childId !== 'string' || !UUID.test(body.childId) || typeof body.sessionId !== 'string' || !UUID.test(body.sessionId)) return failure(400)
    if (body.operation === 'tick' && (!Number.isInteger(body.sequence) || (body.sequence as number) < 1 || (body.sequence as number) > 1000000 || typeof body.active !== 'boolean')) return failure(400)
  } catch { return failure(400) }
  try {
    // Existing actions retain normal cookie authentication, ownership and receipt confirmation.
    const data = body.operation === 'begin'
      ? await beginKidsUsage(body.childId as string, body.sessionId as string)
      : await recordKidsUsage(body.childId as string, body.sessionId as string, body.sequence as number, body.active as boolean)
    return NextResponse.json(data, { headers })
  } catch { return failure(403) }
}
