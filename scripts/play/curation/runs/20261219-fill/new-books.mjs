// scripts/play/curation/runs/20261219-fill/new-books.mjs — 읽기 전용: 이번에 넣은 책 목록(꾸러미 id·개정·SHA) + 활성 선정표 칸 집계 → new-books.json · grid.json
// 실행: node --tls-max-v1.2 scripts/play/curation/runs/20261219-fill/new-books.mjs
import fs from 'node:fs'
import path from 'node:path'
import { createClient } from '@supabase/supabase-js'
const D = path.resolve('scripts/play/curation/runs/20261219-fill')
for (const line of fs.readFileSync('apps/web/.env.local', 'utf8').split(/\r?\n/)) { const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/); if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '') }
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })
const adds = JSON.parse(fs.readFileSync(path.join(D, 'changes.json'), 'utf8')).changes.filter((c) => c.op === 'add')
const { data: bun, error } = await db.from('play_book_bundles').select('id,book_id,revision,status,elements_sha256').in('book_id', adds.map((a) => a.id)).is('edition_id', null)
if (error) throw new Error(error.message)
const items = adds.map((a) => { const b = bun.filter((x) => x.book_id === a.id).sort((x, y) => y.revision - x.revision)[0]; return { bookId: a.id, title: a.title, source: a.source, word_count: a.word_count, stage: a.stage, type: a.type, stem: a.stem, stem_loop: a.stem_loop, shelf: a.shelf, kind: a.kind, fills: a.fills, bundle_id: b?.id ?? null, bundle_revision: b?.revision ?? null, bundle_status: b?.status ?? null, bundle_sha: b?.elements_sha256 ?? null } })
fs.writeFileSync(path.join(D, 'new-books.json'), JSON.stringify({ generated_at: '2026-12-19', review: 'ai_review', note: '재료 준비용 — 새로 넣은 책(빈 칸 14 · 비율 교체 6). 꾸러미는 draft(제출·승인 없음).', items }, null, 1) + '\n')
const all = []
for (let from = 0; ; from += 500) {
  const { data } = await db.from('library_books').select('id,curation_metadata->play_slate_p500').not('curation_metadata->play_slate_p500', 'is', null).range(from, from + 499)
  all.push(...data); if (data.length < 500) break
}
const act = all.filter((b) => !('excluded' in b.play_slate_p500))
const g = {}; for (const b of act) { const s = b.play_slate_p500; const k = `${s.stage}:${s.type}`; g[k] ??= { n: 0, stem: 0 }; g[k].n++; if (s.stem) g[k].stem++ }
const byStage = {}; for (const b of act) byStage[b.play_slate_p500.stage] = (byStage[b.play_slate_p500.stage] ?? 0) + 1
const grid = { active: act.length, stem: act.filter((b) => b.play_slate_p500.stem).length, byStage, byStageType: g }
fs.writeFileSync(path.join(D, 'grid.json'), JSON.stringify(grid, null, 1) + '\n')
console.log(JSON.stringify(grid), items.filter((i) => !i.bundle_id).length, 'without bundle', items.map((i) => i.bundle_status).join(','))
