// apps/web/src/lib/play-factory/guide-pipeline-server.ts
//
// 이끎 파이프라인 판(guide-pipeline.ts)에 넣을 행을 DB 에서 읽는다. 읽기만 한다(쓰기 없음).
// 책은 책 작업대 목록(listWorkbenchBooks)을 그대로 쓰고, 권리 열과 꾸러미(elements 포함)만 더 읽는다.

import 'server-only'

import type { SupabaseClient } from '@supabase/supabase-js'

import { createAdminClient } from '@/lib/supabase/admin'

import type { PlayBookBundleElements } from './book-bundle'
import { listWorkbenchBooks } from './book-workbench-server'
import type { GuidePipelineBook, GuidePipelineBundle } from './guide-pipeline'
import { englishTokens, gatedStoryWords, storyWordLookups } from './guide-words'
import { parsePlayLoop } from './loop-classify'

type Rows = { data: Record<string, unknown>[] | null; error: { message: string } | null }

export async function loadGuidePipelineInput(client: SupabaseClient = createAdminClient() as unknown as SupabaseClient): Promise<{ book: GuidePipelineBook; bundle: GuidePipelineBundle | null }[]> {
  const books = await listWorkbenchBooks(client)
  const ids = books.map((b) => b.id)
  const [lic, bun] = await Promise.all([
    ids.length ? (client.from('library_books').select('id,license,play_loop:curation_metadata->play_loop').in('id', ids) as unknown as Promise<Rows>) : Promise.resolve({ data: [], error: null } as Rows),
    client.from('play_book_bundles').select('book_id,status,revision,elements').neq('status', 'retired').limit(2000) as unknown as Promise<Rows>,
  ])
  if (lic.error || !lic.data) throw new Error('도서 권리를 읽지 못했습니다.')
  if (bun.error || !bun.data) throw new Error('책 꾸러미를 읽지 못했습니다.')
  const loop = new Map(lic.data.map((r) => [String(r.id), parsePlayLoop(r.play_loop)]))
  const license = new Map(lic.data.map((r) => [String(r.id), typeof r.license === 'string' ? r.license : null]))
  const bundle = new Map<string, GuidePipelineBundle>()
  for (const r of bun.data) {
    const k = String(r.book_id), rev = typeof r.revision === 'number' ? r.revision : 1
    const prev = bundle.get(k)
    if (prev && prev.revision >= rev) continue
    bundle.set(k, { status: String(r.status ?? ''), revision: rev, elements: (r.elements && typeof r.elements === 'object' ? r.elements : {}) as Partial<PlayBookBundleElements> })
  }
  const withBundle = [...bundle.keys()]
  const alt = new Map<string, string[]>()
  if (withBundle.length) {
    const ill = (await (client.from('library_books').select('id,illustrations').in('id', withBundle) as unknown as Promise<Rows>))
    if (ill.error || !ill.data) throw new Error('책 쪽 글을 읽지 못했습니다.')
    for (const r of ill.data) alt.set(String(r.id), Array.isArray(r.illustrations) ? (r.illustrations as { alt?: unknown }[]).map((i) => (typeof i?.alt === 'string' ? i.alt : '')).filter(Boolean) : [])
  }
  // 이야기 낱말 관문 통과 낱말(dictionary_kid_core) — 섬 1~3 영어 검사(W5). 못 읽으면 빈 목록(더 엄격하게 막힌다).
  const tokens = storyWordLookups([...new Set([...alt.values()].flat().flatMap((t) => englishTokens(t)))])
  const gated = new Set<string>()
  for (let i = 0; i < tokens.length; i += 500) {
    const r = (await (client.from('dictionary_kid_core').select('word').in('word', tokens.slice(i, i + 500)) as unknown as Promise<Rows>))
    if (!r.error) for (const x of r.data ?? []) gated.add(String(x.word))
  }
  const storyWordsOf = (id: string) => gatedStoryWords((alt.get(id) ?? []).flatMap((t) => englishTokens(t)), gated)
  return books.map((b) => ({
    book: { id: b.id, title: b.title, status: b.status, license: license.get(b.id) ?? null, ageBand: b.ageBand, vLevel: b.vLevel, verdict: b.review.verdict, blocker: b.review.blocker, pageCount: b.pageCount, edition: b.edition, loop: loop.get(b.id) ?? null, bookWords: alt.get(b.id), storyWords: storyWordsOf(b.id) },
    bundle: bundle.get(b.id) ?? null,
  }))
}
