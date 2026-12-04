// apps/web/src/app/api/admin/library/seed-catalog-browse/route.ts
//
// GET /api/admin/library/seed-catalog-browse?source=&genre=&audience=&verdict=&pop=&owned=&q=&sort=&offset=
//   관리자 「추천 시드 › 카탈로그」 보기 — library_seed_catalog 읽기 전용(admin 전용, service role).
// 응답: 200 { rows: CatalogBrowseRow[], total, offset, pageSize }
//   ?summary=1 → 200 { summary: CatalogSummary } (깔때기·소스×권리 행렬, 필터 무관)

import { NextResponse } from 'next/server'

import { requireAdminApi } from '@/lib/auth/require-admin-api'
import { createAdminClient } from '@/lib/supabase/admin'
import { CATALOG_PAGE_SIZE, parseCatalogFilter } from '@/lib/library/catalog/browse'
import { browseSeedCatalog, summarizeSeedCatalog } from '@/lib/library/catalog/browse-query'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET(request: Request): Promise<NextResponse> {
  const adminOrError = await requireAdminApi()
  if (adminOrError instanceof NextResponse) return adminOrError

  const params = new URL(request.url).searchParams
  const filter = parseCatalogFilter(params)
  try {
    if (params.get('summary') === '1') {
      const summary = await summarizeSeedCatalog(createAdminClient() as never)
      return NextResponse.json({ summary })
    }
    const { rows, total } = await browseSeedCatalog(createAdminClient() as never, filter)
    return NextResponse.json({ rows, total, offset: filter.offset, pageSize: filter.limit ?? CATALOG_PAGE_SIZE })
  } catch (e) {
    return NextResponse.json(
      { error: 'QueryFailed', message: e instanceof Error ? e.message : String(e) },
      { status: 500 },
    )
  }
}
