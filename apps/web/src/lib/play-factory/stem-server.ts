// apps/web/src/lib/play-factory/stem-server.ts
//
// STEM 탭(/admin/play/stem)용 읽기 — 색인의 연결 책을 library_seed_catalog 와 맞춘다. 쓰기 없음.
// curation_meta.storyweaver_stem 저장은 승인 뒤 stemCatalogSql 의 SQL 로 한다(마이그레이션 없음, 키 하나 추가).

import 'server-only'

import type { SupabaseClient } from '@supabase/supabase-js'

import { readPlayUsage, usageJudged, usageHasUse } from '@/lib/play-content/storyweaver-usage'
import { createAdminClient } from '@/lib/supabase/admin'

import { STEM_INDEX, type StemIndex } from './stem'

export interface StemBookState {
  swId: string
  catalogId: string
  title: string
  level: string | null
  imported: boolean
  usage: 'none' | 'draft' | 'judged' | 'has_use'
  stemSaved: boolean
}

type Rows = { data: Record<string, unknown>[] | null; error: { message: string } | null }

export async function loadStemBooks(index: StemIndex = STEM_INDEX, client: SupabaseClient = createAdminClient() as unknown as SupabaseClient): Promise<Map<string, StemBookState>> {
  const ids = [...new Set(index.plans.flatMap((p) => p.books.map((b) => b.id)))]
  const out = new Map<string, StemBookState>()
  for (let i = 0; i < ids.length; i += 100) {
    const chunk = ids.slice(i, i + 100)
    const r = (await (client.from('library_seed_catalog')
      .select('id,source_id,title,imported_to_books,level:curation_meta->storyweaver->>level,play_usage:curation_meta->play_usage,stem:curation_meta->storyweaver_stem')
      .eq('source', 'storyweaver')
      .or(chunk.map((id) => `source_id.like.${id}-%,source_id.eq.${id}`).join(',')) as unknown as Promise<Rows>))
    if (r.error || !Array.isArray(r.data)) throw new Error('StoryWeaver 카탈로그를 읽지 못했습니다.')
    for (const row of r.data) {
      const swId = String(row.source_id ?? '').match(/^(\d+)/)?.[1]
      if (!swId || !chunk.includes(swId) || out.has(swId)) continue
      const u = readPlayUsage({ play_usage: row.play_usage })
      out.set(swId, {
        swId,
        catalogId: String(row.id),
        title: String(row.title ?? ''),
        level: typeof row.level === 'string' ? row.level : null,
        imported: row.imported_to_books === true,
        usage: !u ? 'none' : usageHasUse(u) ? 'has_use' : usageJudged(u) ? 'judged' : 'draft',
        stemSaved: !!row.stem,
      })
    }
  }
  return out
}
