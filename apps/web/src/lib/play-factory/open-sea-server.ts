// apps/web/src/lib/play-factory/open-sea-server.ts
// 열린 바다 재고 판의 「카탈로그에 있으나 입고 전」 수 — StoryWeaver 영어 카탈로그를 단계(2·3·4)별로 센다. 읽기만 한다.
import 'server-only'

import type { SupabaseClient } from '@supabase/supabase-js'

import { createAdminClient } from '@/lib/supabase/admin'

import { OPEN_SEA_STAGES, type OpenSeaStage } from './open-sea'

export async function loadOpenSeaCatalogCounts(client = createAdminClient() as unknown as SupabaseClient): Promise<Partial<Record<OpenSeaStage, number>>> {
  const out: Partial<Record<OpenSeaStage, number>> = {}
  await Promise.all(OPEN_SEA_STAGES.map(async (s) => {
    const { count, error } = await client.from('library_seed_catalog').select('id', { count: 'exact', head: true })
      .ilike('source', '%storyweaver%').eq('language', 'en').is('imported_book_id', null).eq('curation_meta->storyweaver->>level', String(s))
    if (error || count === null) throw new Error('카탈로그 단계 수를 읽지 못했습니다.')
    out[s] = count
  }))
  return out
}
