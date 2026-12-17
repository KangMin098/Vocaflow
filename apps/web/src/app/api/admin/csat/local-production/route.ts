// apps/web/src/app/api/admin/csat/local-production/route.ts
import { resolve } from 'node:path'

import { NextRequest, NextResponse } from 'next/server'

import { requireAdminApi } from '@/lib/auth/require-admin-api'
import { Studio } from '@/lib/textbook/studio-service'
import { LocalSampleProduction, SampleProductionError } from '@/lib/textbook/local-sample-production'

export const dynamic = 'force-dynamic'
const json = (value: unknown, status = 200) => NextResponse.json(value, { status, headers: { 'Cache-Control': 'no-store' } })
const studio = new Studio(resolve(process.cwd(), '../../work/everyen-studio'))
const production = new LocalSampleProduction(resolve(process.cwd(), '../../work/everyen-factory'), () => new Date().toISOString())
export async function POST(request: NextRequest) {
  const admin = await requireAdminApi()
  if (admin instanceof NextResponse) return admin
  if (process.env.NODE_ENV === 'production') return json({ error: 'local_development_only' }, 503)
  if (request.headers.get('origin') !== request.nextUrl.origin) return json({ error: 'origin_required' }, 403)
  if (!request.headers.get('content-type')?.startsWith('application/json')) return json({ error: 'json_required' }, 415)
  if (Number(request.headers.get('content-length')) > 600000) return json({ error: 'body_too_large' }, 413)
  const reader = request.body?.getReader()
  if (!reader) return json({ error: 'empty_request' }, 400)
  let bytes = 0
  const parts: Uint8Array[] = []
  while (true) {
    const result = await reader.read()
    if (result.done) break
    bytes += result.value.byteLength
    if (bytes > 600000) { await reader.cancel(); return json({ error: 'body_too_large' }, 413) }
    parts.push(result.value)
  }
  try {
    const input=JSON.parse(Buffer.concat(parts).toString('utf8'))
    if(typeof input?.action==='string' && input.action.startsWith('studio.')){
      try { return json(await studio.execute(admin.id,input)) }
      catch(error){
        const message=error instanceof Error ? error.message : ''
        return json({error:/^(studio|source|study|invalid)_[a-z_]+$/.test(message)?message:'studio_rejected'},message==='studio_self'?403:422)
      }
    }
    return json(await production.execute(admin.id,input))
  }
  catch (error) {
    if (error instanceof SampleProductionError) return json({ error: error.code }, error.status)
    if (error instanceof SyntaxError) return json({ error: 'invalid_json' }, 400)
    // Parser errors must fail closed without echoing source text or user identifiers.
    return json({ error: 'local_production_rejected' }, 422)
  }
}
