// apps/web/src/app/api/admin/library/seed-catalog-browse/route.ts
//
// GET /api/admin/library/seed-catalog-browse?source=&genre=&audience=&verdict=&pop=&owned=&q=&sort=&offset=
//   관리자 「추천 시드 › 카탈로그」 보기 — library_seed_catalog 읽기 전용(admin 전용, service role).
// 응답: 200 { rows: CatalogBrowseRow[], total, offset, pageSize }
//   ?summary=1 → 200 { summary, genreMap } (깔때기·권리 행렬·장르 지도, 필터 무관)

import { NextResponse } from 'next/server'

import { requireAdminApi } from '@/lib/auth/require-admin-api'
import { createAdminClient } from '@/lib/supabase/admin'
import { CATALOG_PAGE_SIZE, parseCatalogFilter } from '@/lib/library/catalog/browse'
import { browseSeedCatalog, browseSeedCatalogGenre, summarizeSeedCatalogAndGenreMap } from '@/lib/library/catalog/browse-query'
import { GENRE_MAP_FORMS, GENRE_MAP_GENRES, type GenreMapForm } from '@/lib/library/catalog/genre-map'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET(request: Request): Promise<NextResponse> {
  const adminOrError = await requireAdminApi()
  if (adminOrError instanceof NextResponse) return adminOrError

  const params = new URL(request.url).searchParams
  const filter = parseCatalogFilter(params)
  try {
    const genreKey = params.get('genreKey')
    if (genreKey && (GENRE_MAP_GENRES as readonly string[]).includes(genreKey)) {
      const audience = params.get('audience')
      if (audience !== 'child' && audience !== 'teen' && audience !== 'adult') {
        return NextResponse.json({ error: 'InvalidAudience' }, { status: 400 })
      }
      const rawForm = params.get('form')
      const form = rawForm && (GENRE_MAP_FORMS as readonly string[]).includes(rawForm) ? rawForm as GenreMapForm : null
      const { rows, total } = await browseSeedCatalogGenre(createAdminClient() as never, {
        genre: genreKey as (typeof GENRE_MAP_GENRES)[number], audience, form, offset: filter.offset, limit: filter.limit ?? CATALOG_PAGE_SIZE,
      })
      return NextResponse.json({ rows, total, offset: filter.offset, pageSize: filter.limit ?? CATALOG_PAGE_SIZE })
    }
    if (params.get('summary') === '1') {
      const { summary, genreMap } = await summarizeSeedCatalogAndGenreMap(createAdminClient() as never)
      return NextResponse.json({ summary, genreMap })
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
