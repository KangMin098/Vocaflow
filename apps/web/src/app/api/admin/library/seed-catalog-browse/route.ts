// apps/web/src/app/api/admin/library/seed-catalog-browse/route.ts
//
// GET /api/admin/library/seed-catalog-browse?source=&genre=&audience=&verdict=&pop=&owned=&q=&sort=&offset=
//   관리자 「추천 시드 › 카탈로그」 보기 — library_seed_catalog 읽기 전용(admin 전용, service role).
// 응답: 200 { rows: CatalogBrowseRow[], total, offset, pageSize }

import { NextResponse } from 'next/server'

import { requireAdminApi } from '@/lib/auth/require-admin-api'
import { createAdminClient } from '@/lib/supabase/admin'
import { CATALOG_PAGE_SIZE, parseCatalogFilter } from '@/lib/library/catalog/browse'
import { browseSeedCatalog } from '@/lib/library/catalog/browse-query'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET(request: Request): Promise<NextResponse> {
  const adminOrError = await requireAdminApi()
  if (adminOrError instanceof NextResponse) return adminOrError

  const filter = parseCatalogFilter(new URL(request.url).searchParams)
  try {
    const { rows, total } = await browseSeedCatalog(createAdminClient() as never, filter)
    return NextResponse.json({ rows, total, offset: filter.offset, pageSize: CATALOG_PAGE_SIZE })
  } catch (e) {
    return NextResponse.json(
      { error: 'QueryFailed', message: e instanceof Error ? e.message : String(e) },
      { status: 500 },
    )
  }
}
