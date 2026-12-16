// scripts/play/ladder/open-sea-drafts.mts
// 비-StoryWeaver 새 입고책(ASB·Let's Read) 카탈로그 행에 play_usage·content_age 초안(status draft)을 넣는다.
// 단계 = open-sea-stage.ts 매핑 · 새 낱말 = ladderNewWords(단계별 사다리, 아는 낱말 = 섬 1~3 + dictionary_kid_core).
// 기존 키는 보존: play_usage 는 mergeUsageRecompute, content_age 는 없을 때만. 사용: pnpm exec tsx --tsconfig apps/web/tsconfig.json --env-file=apps/web/.env.local scripts/play/ladder/open-sea-drafts.mts <ids-file...> [--commit]
import fs from 'node:fs'
import { createClient } from '@supabase/supabase-js'
import { openSeaStageFromSourceLevel } from '../../../apps/web/src/lib/play-factory/open-sea-stage.ts'
import { draftContentAge, draftPlayUsage, ladderNewWords, mergeUsageRecompute } from '../../../apps/web/src/lib/play-factory/usage-draft.ts'
import { ISLAND_WORDS } from '../../../apps/web/src/lib/play-factory/guide-words.ts'

const commit = process.argv.includes('--commit')
const target = new Set(process.argv.slice(2).filter((a) => !a.startsWith('--')).flatMap((f) => fs.readFileSync(f, 'utf8').split(/\s+/).filter(Boolean)))
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } })
const all = async <T,>(q: (a: number, b: number) => PromiseLike<{ data: T[] | null; error: unknown }>) => { const o: T[] = []; for (let a = 0; ; a += 1000) { const r = await q(a, a + 999); if (r.error) throw r.error; o.push(...(r.data ?? [])); if ((r.data ?? []).length < 1000) return o } }

type Cat = { id: string; source: string; imported_book_id: string; word_count: number | null; curation_meta: Record<string, unknown> }
const cat = await all<Cat>((a, b) => db.from('library_seed_catalog').select('id,source,imported_book_id,word_count,curation_meta').in('source', ['african_storybook', 'lets_read']).not('imported_book_id', 'is', null).order('id').range(a, b))
const ids = cat.map((c) => c.imported_book_id)
const texts = new Map<string, string[]>()
for (let i = 0; i < ids.length; i += 200) {
  const { data, error } = await db.from('library_books').select('id,status,illustrations').in('id', ids.slice(i, i + 200)).in('status', ['ready', 'published'])
  if (error) throw error
  for (const b of data ?? []) texts.set(b.id, (Array.isArray(b.illustrations) ? b.illustrations : []).map((x: { alt?: unknown }) => (typeof x?.alt === 'string' ? x.alt : '')).filter(Boolean))
}
const kid = await all<{ word: string }>((a, b) => db.from('dictionary_kid_core').select('word').order('word').range(a, b))
const stageOf = (c: Cat) => openSeaStageFromSourceLevel(c.source, c.curation_meta?.reading_level)
const ladder = ladderNewWords(cat.filter((c) => texts.has(c.imported_book_id)).map((c) => ({ id: c.imported_book_id, group: stageOf(c), texts: texts.get(c.imported_book_id)! })), [...ISLAND_WORDS[3], ...kid.map((k) => k.word)])

const now = new Date().toISOString()
const tally: Record<string, number> = {}
const bump = (k: string) => { tally[k] = (tally[k] ?? 0) + 1 }
for (const c of cat) {
  if (!target.has(c.imported_book_id)) continue
  if (!texts.has(c.imported_book_id)) { bump('not_ready'); continue }
  const stage = stageOf(c)
  const rung = ladder.get(c.imported_book_id)
  const draft = draftPlayUsage({ stage, wordCount: c.word_count ?? rung?.tokens ?? null, newWords: rung?.newWords ?? null, pictureOnly: false, tokens: rung?.tokens ?? null, ccBy: true }, now)
  const usage = mergeUsageRecompute(c.curation_meta?.play_usage, draft)
  const age = c.curation_meta?.content_age ? null : draftContentAge({ stage, wordCount: c.word_count ?? rung?.tokens ?? null }, now)
  for (const k of ['walk', 'aloud', 'read', 'play_edition']) if ((draft as Record<string, { bands?: string[] }>)[k]?.bands?.length) bump(`usage:${k}`)
  if (draft.flags?.length) for (const f of draft.flags) bump(`flag:${f}`)
  if (age) bump(`age:${age.value}`)
  if (!usage && !age) { bump('unchanged'); continue }
  const meta = { ...c.curation_meta, ...(usage ? { play_usage: usage } : {}), ...(age ? { content_age: age } : {}) }
  if (commit) { const { error } = await db.from('library_seed_catalog').update({ curation_meta: meta }).eq('id', c.id); if (error) throw error }
  bump(commit ? 'written' : 'would_write')
}
console.log(JSON.stringify({ target: target.size, tally }, null, 1))
