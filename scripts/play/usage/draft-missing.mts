// scripts/play/usage/draft-missing.mts
// 낭독이 있는 꾸러미인데 카탈로그에 쓰임 초안(play_usage)이 없는 책 — 초안을 계산해 키 하나만 더한다(있으면 건드리지 않음 · 삭제 없음).
// 초안 계산은 usage-draft.ts draftPlayUsage(kid-curate.mjs 와 같은 입력: 단계 = StoryWeaver 단계 또는 낱말 수 추정, 새 낱말 수 모름).
// 실행(apps/web 에서): node --env-file=<repo>/apps/web/.env.local --tls-max-v1.2 <tsx cli> --conditions=react-server --tsconfig tsconfig.json ../../scripts/play/usage/draft-missing.mts [--ids <id,…>] [--commit]
// 재실행 안전: 이미 play_usage 가 있는 행은 건너뛴다.
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { draftPlayUsage } from '../../../apps/web/src/lib/play-factory/usage-draft'
import { openSeaStage } from '../../../apps/web/src/lib/play-factory/open-sea-stage'
import { readWordCount } from '../../../apps/web/src/lib/play-factory/book-bundle'

const commit = process.argv.includes('--commit')
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } }) as unknown as SupabaseClient
const now = new Date().toISOString()

const { data: bundles, error } = await db.from('play_book_bundles').select('book_id,revision,elements').is('edition_id', null).order('revision', { ascending: false })
if (error || !bundles) throw new Error('꾸러미를 읽지 못했다')
const latest = new Map<string, { elements: Record<string, unknown> }>()
for (const b of bundles) if (!latest.has(b.book_id)) latest.set(b.book_id, b)
// 32차: --ids <id,…> — 낭독 없는 새 꾸러미 책(열린 바다 새 책)도 고른 책만 초안을 만든다(꾸러미가 있어야 한다).
const idsArg = process.argv.includes('--ids') ? process.argv[process.argv.indexOf('--ids') + 1].split(',').filter(Boolean) : null
const narrated = idsArg ? idsArg.filter((id) => latest.has(id)) : [...latest].filter(([, b]) => b.elements.narration_v2).map(([id]) => id)

const out: { book_id: string; title: string; stage: number | null; wordCount: number | null; kinds: string[]; wrote: boolean; why?: string }[] = []
for (const id of narrated) {
  const { data: cats } = await db.from('library_seed_catalog').select('id,curation_meta').eq('imported_book_id', id).limit(1)
  const c = cats?.[0]
  if (!c) { out.push({ book_id: id, title: '', stage: null, wordCount: null, kinds: [], wrote: false, why: '카탈로그 행 없음' }); continue }
  const meta = (c.curation_meta ?? {}) as Record<string, unknown>
  if (meta.play_usage) continue
  const { data: bk } = await db.from('library_books').select('title,license,source,word_count,curation_metadata').eq('id', id).single()
  const sw = (bk?.curation_metadata as { storyweaver?: { level?: unknown } } | null)?.storyweaver?.level
  const swLevel = sw == null || sw === '' ? null : Number(sw)
  const wc = readWordCount(latest.get(id)!.elements) ?? bk?.word_count ?? null
  const stage = openSeaStage({ source: bk?.source ?? '', swLevel: Number.isInteger(swLevel) ? swLevel : null, sourceLevel: meta.reading_level, storedStage: meta.open_sea_stage, wordCount: wc })
  const usage = draftPlayUsage({ stage: stage ?? null, wordCount: wc, newWords: null, pictureOnly: false, tokens: wc, ccBy: /CC[ -]BY[ -][0-9.]+$/i.test(String(bk?.license ?? '')) }, now)
  const kinds = ['walk', 'aloud', 'read', 'play_edition'].filter((k) => (usage as Record<string, unknown>)[k])
  let wrote = false
  if (commit) {
    const { data: up, error: e2 } = await db.from('library_seed_catalog').update({ curation_meta: { ...meta, play_usage: usage } }).eq('id', c.id).is('curation_meta->play_usage', null).select('id')
    if (e2) throw new Error(e2.message)
    wrote = !!up?.length
  }
  out.push({ book_id: id, title: bk?.title ?? '', stage: stage ?? null, wordCount: wc, kinds, wrote })
}
console.log(JSON.stringify({ commit, rows: out }, null, 1))
