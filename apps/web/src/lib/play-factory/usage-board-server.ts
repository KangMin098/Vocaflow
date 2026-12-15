// apps/web/src/lib/play-factory/usage-board-server.ts
//
// 쓰임 판정·덮음 판(usage-draft.ts)에 넣을 행을 DB 에서 읽는다. 읽기만 한다 —
// play_usage 저장은 승인 뒤 usageUpdateSql 의 SQL 로 한다.

import 'server-only'

import type { SupabaseClient } from '@supabase/supabase-js'

import { createAdminClient } from '@/lib/supabase/admin'

import type { CoverageRow } from './usage-draft'

type Rows = { data: Record<string, unknown>[] | null; error: { message: string } | null }
const PAGE = 1000
const MAX_PAGES = 40

export interface UsageBoardBook { id: string; title: string; stage: number | null; wordCount: number | null; meta: unknown; published: boolean }

const stageOf = (v: unknown): number | null => {
  const n = Number(v)
  return Number.isInteger(n) && n >= 1 && n <= 4 ? n : null
}

async function paged(q: (from: number, to: number) => Promise<Rows>, label: string): Promise<Record<string, unknown>[]> {
  const out: Record<string, unknown>[] = []
  for (let p = 0; p < MAX_PAGES; p++) {
    const r = await q(p * PAGE, p * PAGE + PAGE - 1)
    if (r.error || !Array.isArray(r.data)) throw new Error(`${label}을(를) 읽지 못했습니다.`)
    out.push(...r.data)
    if (r.data.length < PAGE) break
  }
  return out
}

export async function loadUsageBoard(client: SupabaseClient = createAdminClient() as unknown as SupabaseClient): Promise<{ books: UsageBoardBook[]; publishedWords: string[]; gatedWords: string[] }> {
  const [catalog, bundles, gated] = await Promise.all([
    paged((a, b) => client.from('library_seed_catalog').select('id,title,word_count,imported_book_id,level:curation_meta->storyweaver->>level,play_usage:curation_meta->play_usage').ilike('source', '%storyweaver%').eq('language', 'en').order('id').range(a, b) as unknown as Promise<Rows>, 'StoryWeaver 카탈로그'),
    client.from('play_book_bundles').select('book_id,status').in('status', ['approved', 'published']).limit(1000) as unknown as Promise<Rows>,
    paged((a, b) => client.from('dictionary_kid_core').select('word').order('word').range(a, b) as unknown as Promise<Rows>, '관문 통과 낱말'),
  ])
  if (bundles.error) throw new Error('책 꾸러미를 읽지 못했습니다.')
  const pubIds = new Set((bundles.data ?? []).map((r) => String(r.book_id)))
  const books = catalog.map((r) => ({
    id: String(r.id),
    title: String(r.title ?? ''),
    stage: stageOf(r.level),
    wordCount: typeof r.word_count === 'number' ? r.word_count : null,
    meta: { play_usage: r.play_usage },
    published: typeof r.imported_book_id === 'string' && pubIds.has(r.imported_book_id),
  }))
  let publishedWords: string[] = []
  if (pubIds.size) {
    const lb = (await (client.from('library_books').select('id,illustrations').in('id', [...pubIds]) as unknown as Promise<Rows>))
    if (!lb.error) publishedWords = [...new Set((lb.data ?? []).flatMap((b) => (Array.isArray(b.illustrations) ? b.illustrations : []).flatMap((i: { alt?: unknown }) => (typeof i?.alt === 'string' ? i.alt.toLowerCase().match(/[a-z]+(?:'[a-z]+)?/g) ?? [] : []))))]
  }
  return { books, publishedWords, gatedWords: gated.map((r) => String(r.word)) }
}

export const coverageRows = (books: readonly UsageBoardBook[]): CoverageRow[] => books.map((b) => ({ stage: b.stage, meta: b.meta, published: b.published }))
