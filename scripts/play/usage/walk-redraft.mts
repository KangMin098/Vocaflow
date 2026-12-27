// scripts/play/usage/walk-redraft.mts
// 보완(2026-12-21 저녁) — 글 없는 섬 1 책의 쓰임 초안 walk 를 다시 계산한다(옛 초안은 「그림만으로 이해되지 않는 글 없는 책」으로 뺐다).
// 대상: 구간별 재고와 같은 함수(loadStockBooks · isWordless)로 고른 글 없는 책 중 섬 1. 사용자 확정(confirmed) walk 는 건드리지 않는다.
// 바꾸는 것: play_usage.walk 와 drafted_at 두 키(다른 칸·다른 curation_meta 키 보존). drafted_at 이 바뀌어 옛 AI 일치는 낡은 것이 된다(재판정 필요).
// play_usage 가 없는 책은 draftPlayUsage 로 새 초안 전체를 더한다.
// 실행(apps/web): node --env-file=<repo>/apps/web/.env.local --tls-max-v1.2 <tsx cli> --conditions=react-server --tsconfig tsconfig.json ../../scripts/play/usage/walk-redraft.mts [--commit] [--backup <file.jsonl>]
// 재실행 안전: walk 가 이미 새 초안(status draft · bands 1-2 포함)이면 건너뛴다. 되돌리기: 백업 jsonl 의 curation_meta 로 그 행을 덮는다.
import fs from 'node:fs'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { loadStockBooks } from '../../../apps/web/src/lib/play-factory/band-stock-server'
import { isWordless } from '../../../apps/web/src/lib/play-factory/band-stock'
import { draftPlayUsage } from '../../../apps/web/src/lib/play-factory/usage-draft'

const commit = process.argv.includes('--commit')
const bi = process.argv.indexOf('--backup')
const backup = bi > 0 ? process.argv[bi + 1] : null
if (commit && !backup) throw new Error('--commit 에는 --backup <file.jsonl> 이 필요하다')
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } }) as unknown as SupabaseClient
const now = new Date().toISOString()

const targets = (await loadStockBooks(db)).filter((b) => b.island === 1 && isWordless(b))
const fresh = draftPlayUsage({ stage: 0, wordCount: 0, newWords: null, pictureOnly: false, tokens: 0 }, now)
const out: { book_id: string; title: string; action: string }[] = []
for (const b of targets) {
  const { data: cats, error } = await db.from('library_seed_catalog').select('id,curation_meta').eq('imported_book_id', b.bookId).limit(2)
  if (error) throw new Error(error.message)
  if (!cats?.length) { out.push({ book_id: b.bookId, title: b.title, action: 'skip_no_catalog' }); continue }
  if (cats.length > 1) { out.push({ book_id: b.bookId, title: b.title, action: 'skip_many_catalog' }); continue }
  const c = cats[0]
  const meta = (c.curation_meta ?? {}) as Record<string, unknown>
  const pu = meta.play_usage as Record<string, unknown> | undefined
  const walk = pu?.walk as { status?: string; bands?: string[] } | undefined
  if (walk?.status === 'confirmed') { out.push({ book_id: b.bookId, title: b.title, action: 'skip_confirmed' }); continue }
  if (walk?.status === 'draft' && walk.bands?.includes('1-2')) { out.push({ book_id: b.bookId, title: b.title, action: 'skip_already' }); continue }
  const nu = pu ? { ...pu, walk: fresh.walk, drafted_at: now } : fresh
  let action = pu ? 'redraft_walk' : 'add_draft'
  if (commit) {
    fs.appendFileSync(backup!, JSON.stringify({ catalog_id: c.id, book_id: b.bookId, curation_meta: c.curation_meta }) + '\n')
    let q = db.from('library_seed_catalog').update({ curation_meta: { ...meta, play_usage: nu } }).eq('id', c.id)
    q = pu?.drafted_at ? q.eq('curation_meta->play_usage->>drafted_at', String(pu.drafted_at)) : q
    const { data: up, error: e2 } = await q.select('id')
    if (e2) throw new Error(e2.message)
    if (!up?.length) action += '_race_skipped'
  }
  out.push({ book_id: b.bookId, title: b.title, action })
}
console.log(JSON.stringify({ commit, targets: targets.length, drafted_at: now, rows: out }, null, 1))
