// apps/web/src/components/hub-band/line-text.ts
// 「한 줄 책」 카드의 글 대체 — 미취학 서가(V0~V1)에 발행 **도서**가 없을 때, 같은 칸 범위의 낮은 칸 발행 **글**
// (library_articles · track low_rung_reading 자작 30편, 2026-12-05 발행)을 연다(6막 1차 결함 #5).
// 칸 범위: 흔히 서는 칸(shelfRange) 먼저, 없으면 구간 전체 범위(미취학 0~2). 연령대는 kids·all 만(band-shelf 규칙).
// 못 읽으면 null — 카드는 「준비 중」으로 남는다(0 으로 접지 않는다는 load.ts 규칙과 같다).

import type { SupabaseClient } from '@supabase/supabase-js'

import { bandById, shelfRange } from '@/lib/curriculum/bands'

export interface HubLineText {
  id: string
  title: string
  level: number
  href: string
}

async function firstIn(db: SupabaseClient, lo: number, hi: number): Promise<HubLineText | null> {
  const { data, error } = await db
    .from('library_articles')
    .select('id, title, readable_from_v')
    .eq('status', 'published')
    .eq('copyright_safe_in_kr', true)
    .in('age_band', ['kids', 'all'])
    .gte('readable_from_v', lo)
    .lte('readable_from_v', hi)
    .order('readable_from_v')
    .order('title')
    .limit(1)
  if (error || !Array.isArray(data)) return null
  const r = data[0] as { id?: unknown; title?: unknown; readable_from_v?: unknown } | undefined
  if (!r || typeof r.id !== 'string' || typeof r.title !== 'string' || typeof r.readable_from_v !== 'number') return null
  return { id: r.id, title: r.title, level: r.readable_from_v, href: `/library/scripts/${encodeURIComponent(r.id)}` }
}

export async function loadLineText(db: SupabaseClient, band: 'preschool' | 'elementary'): Promise<HubLineText | null> {
  const def = bandById(band)
  if (!def) return null
  try {
    const typical = shelfRange(def)
    const hit = await firstIn(db, typical.min, typical.max)
    if (hit) return hit
    if (typical.min === def.min && typical.max === def.max) return null
    return await firstIn(db, def.min, def.max)
  } catch {
    return null
  }
}
