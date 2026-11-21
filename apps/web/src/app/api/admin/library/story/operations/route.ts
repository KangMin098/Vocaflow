// apps/web/src/app/api/admin/library/story/operations/route.ts
import { NextResponse } from 'next/server'
import { requireAdminApi } from '@/lib/auth/require-admin-api'
import { readStoryMeasurementAction, readStorySeriesAction } from '@/app/admin/curation/redesign-actions'

export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  const adminOrError = await requireAdminApi()
  if (adminOrError instanceof NextResponse) return adminOrError
  const params = new URL(request.url).searchParams
  const result = params.get('kind') === 'measurement'
    ? await readStoryMeasurementAction(params.get('version') ?? '')
    : await readStorySeriesAction()
  return NextResponse.json(result, { status: result.ok ? 200 : result.stage === 'auth' ? 403 : 400, headers: { 'Cache-Control': 'no-store' } })
}
