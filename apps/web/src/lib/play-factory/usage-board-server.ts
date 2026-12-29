// apps/web/src/lib/play-factory/usage-board-server.ts
//
// 쓰임 판정·덮음 판(usage-draft.ts)에 넣을 행을 DB 에서 읽는다. 읽기만 한다 —
// play_usage 저장은 승인 뒤 usageUpdateSql 의 SQL 로 한다.

import 'server-only'

import type { SupabaseClient } from '@supabase/supabase-js'

import { createAdminClient } from '@/lib/supabase/admin'

import { knowledgeWords } from '../play-content/word-tokens'
import { ISLAND_WORDS } from './guide-words'
import { ladderNewWords, type CoverageRow } from './usage-draft'

type Rows = { data: Record<string, unknown>[] | null; error: { message: string } | null }
const PAGE = 1000
const MAX_PAGES = 40

export interface UsageBoardBook { id: string; title: string; stage: number | null; wordCount: number | null; categories: string[]; meta: unknown; published: boolean }

/** 카탈로그 단계 — StoryWeaver 레벨 1~4, 레벨이 없고 글 없는 책·그림 찾기 주제면 0(판정표 첫 줄). */
export const catalogStage = (level: unknown, categories: unknown): number | null => {
  const n = Number(level)
  if (level !== null && level !== undefined && level !== '' && Number.isInteger(n) && n >= 1 && n <= 4) return n
  return Array.isArray(categories) && categories.some((c) => c === 'Wordless Stories' || c === 'Spotting Books') ? 0 : null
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

export type LadderCounts = ReturnType<typeof ladderNewWords>

export async function loadUsageBoard(client: SupabaseClient = createAdminClient() as unknown as SupabaseClient): Promise<{ books: UsageBoardBook[]; publishedWords: string[]; gatedWords: string[]; ladder: LadderCounts }> {
  const [catalog, bundles, gated] = await Promise.all([
    paged((a, b) => client.from('library_seed_catalog').select('id,title,word_count,imported_book_id,level:curation_meta->storyweaver->>level,categories:curation_meta->storyweaver->categories,play_usage:curation_meta->play_usage,content_age:curation_meta->content_age').ilike('source', '%storyweaver%').eq('language', 'en').order('id').range(a, b) as unknown as Promise<Rows>, 'StoryWeaver 카탈로그'),
    client.from('play_book_bundles').select('book_id,status').in('status', ['approved', 'published']).limit(1000) as unknown as Promise<Rows>,
    paged((a, b) => client.from('dictionary_kid_core').select('word').order('word').range(a, b) as unknown as Promise<Rows>, '관문 통과 낱말'),
  ])
  if (bundles.error) throw new Error('책 꾸러미를 읽지 못했습니다.')
  const pubIds = new Set((bundles.data ?? []).map((r) => String(r.book_id)))
  const books = catalog.map((r) => ({
    id: String(r.id),
    title: String(r.title ?? ''),
    stage: catalogStage(r.level, r.categories),
    wordCount: typeof r.word_count === 'number' ? r.word_count : null,
    categories: Array.isArray(r.categories) ? r.categories.filter((c): c is string => typeof c === 'string') : [],
    meta: { play_usage: r.play_usage, content_age: r.content_age },
    published: typeof r.imported_book_id === 'string' && pubIds.has(r.imported_book_id),
  }))
  let publishedWords: string[] = []
  if (pubIds.size) {
    const lb = (await (client.from('library_books').select('id,illustrations').in('id', [...pubIds]) as unknown as Promise<Rows>))
    // 발행 책이 쓰는 낱말 = 관문 낱말 덮개 판정(앎)용 — knowledgeWords(굽은 따옴표 정리 · 줄임꼴 풀기: don't → do + not).
    if (!lb.error) publishedWords = [...new Set((lb.data ?? []).flatMap((b) => (Array.isArray(b.illustrations) ? b.illustrations : []).flatMap((i: { alt?: unknown }) => (typeof i?.alt === 'string' ? knowledgeWords(i.alt) : []))))]
  }
  const gatedWords = gated.map((r) => String(r.word))
  // 책 사다리(§3.4) — 입고된 책의 쪽 글로 단계별 새 낱말 수를 센다. 아는 낱말 = 섬 1~3 낱말 + 관문 통과 낱말.
  const importedOf = new Map(catalog.filter((r) => typeof r.imported_book_id === 'string').map((r) => [String(r.imported_book_id), String(r.id)]))
  const texts = new Map<string, string[]>()
  const ids = [...importedOf.keys()]
  for (let i = 0; i < ids.length; i += 200) {
    const lb = await (client.from('library_books').select('id,illustrations').in('id', ids.slice(i, i + 200)) as unknown as Promise<Rows>)
    if (lb.error) throw new Error('입고된 책 쪽 글을 읽지 못했습니다.')
    for (const b of lb.data ?? []) texts.set(importedOf.get(String(b.id))!, (Array.isArray(b.illustrations) ? b.illustrations : []).map((x: { alt?: unknown }) => (typeof x?.alt === 'string' ? x.alt : '')).filter(Boolean))
  }
  const ladder = ladderNewWords(books.filter((b) => texts.has(b.id)).map((b) => ({ id: b.id, group: b.stage, texts: texts.get(b.id)! })), [...ISLAND_WORDS[3], ...gatedWords])
  return { books, publishedWords, gatedWords, ladder }
}

export const coverageRows = (books: readonly UsageBoardBook[]): CoverageRow[] => books.map((b) => ({ stage: b.stage, meta: b.meta, published: b.published }))
