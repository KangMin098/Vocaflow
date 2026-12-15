// apps/web/src/lib/play-factory/story-words-server.ts
//
// 이야기 낱말 작업대·책 사다리(story-words.ts · book-ladder.ts)에 넣을 행을 DB 에서 읽는다. 읽기만 한다.
// 모집단 = library_books 중 published·ready 이고 쪽 글(illustrations[].alt)이 있는 책(W1 낱말 곡선과 같다).

import 'server-only'

import type { SupabaseClient } from '@supabase/supabase-js'

import { createAdminClient } from '@/lib/supabase/admin'

import { tokenizeText } from './book-ladder'
import { guideNameTokens } from './guide-pack'
import { dictionaryCandidates, type DictInfo } from './story-words'

type Rows = { data: Record<string, unknown>[] | null; error: { message: string } | null }
const PAGE = 1000
const MAX_PAGES = 40

export interface StoryWordsBook { id: string; title: string; pages: string[]; tokens: string[]; island: number | null; names: Set<string>; hasGuide: boolean }
export interface StoryWordsData { guideBooks: StoryWordsBook[]; corpus: { id: string; tokens: string[] }[]; gated: Set<string> }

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

const pagesOf = (ill: unknown): string[] => (Array.isArray(ill) ? ill.map((i: { alt?: unknown }) => (typeof i?.alt === 'string' ? i.alt : '')) : [])

export async function loadStoryWords(client: SupabaseClient = createAdminClient() as unknown as SupabaseClient): Promise<StoryWordsData> {
  const [bundles, books, gated] = await Promise.all([
    client.from('play_book_bundles').select('book_id,revision,guide:elements->guide').neq('status', 'retired').limit(2000) as unknown as Promise<Rows>,
    paged((a, b) => client.from('library_books').select('id,title,illustrations').in('status', ['published', 'ready']).order('id').range(a, b) as unknown as Promise<Rows>, '그림책 쪽 글'),
    paged((a, b) => client.from('dictionary_kid_core').select('word').order('word').range(a, b) as unknown as Promise<Rows>, '관문 통과 낱말'),
  ])
  if (bundles.error || !bundles.data) throw new Error('책 꾸러미를 읽지 못했습니다.')
  const guideOf = new Map<string, { rev: number; guide: Record<string, unknown> }>()
  for (const r of bundles.data) {
    if (!r.guide || typeof r.guide !== 'object') continue
    const id = String(r.book_id), rev = typeof r.revision === 'number' ? r.revision : 1
    const prev = guideOf.get(id)
    if (!prev || prev.rev < rev) guideOf.set(id, { rev, guide: r.guide as Record<string, unknown> })
  }
  const corpus: { id: string; tokens: string[] }[] = []
  const guideBooks: StoryWordsBook[] = []
  for (const r of books) {
    const pages = pagesOf(r.illustrations)
    const tokens = pages.flatMap(tokenizeText)
    if (tokens.length) corpus.push({ id: String(r.id), tokens })
    const g = guideOf.get(String(r.id))
    if (g) {
      const island = Number(g.guide.island)
      guideBooks.push({ id: String(r.id), title: String(r.title ?? ''), pages, tokens, island: Number.isInteger(island) ? island : null, names: guideNameTokens({ names: g.guide.names as string[] | undefined }), hasGuide: true })
    }
  }
  guideBooks.sort((a, b) => a.title.localeCompare(b.title))
  return { guideBooks, corpus, gated: new Set(gated.map((r) => String(r.word).toLowerCase())) }
}

/** 책 한 권의 낱말 후보를 사전에서 찾는다(archived 제외). */
export async function loadDictionaryFor(words: readonly string[], client: SupabaseClient = createAdminClient() as unknown as SupabaseClient): Promise<Map<string, DictInfo>> {
  const cands = [...new Set(words.flatMap(dictionaryCandidates))]
  const out = new Map<string, DictInfo>()
  for (let i = 0; i < cands.length; i += 300) {
    const r = (await (client.from('shared_dictionary').select('word,kid_safe').in('word', cands.slice(i, i + 300)).not('archived', 'is', true) as unknown as Promise<Rows>))
    if (r.error || !r.data) throw new Error('사전을 읽지 못했습니다.')
    for (const x of r.data) out.set(String(x.word), { kidSafe: typeof x.kid_safe === 'boolean' ? x.kid_safe : null })
  }
  return out
}
