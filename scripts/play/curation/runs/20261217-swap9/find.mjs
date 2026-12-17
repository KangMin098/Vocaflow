// scripts/play/curation/runs/20261217-swap9/find.mjs
// 읽기 전용 — 교체 대상 9권 찾기(꾸러미 id 접두 4 + 제목 5) → targets.json
import fs from 'node:fs'
import path from 'node:path'
import { createClient } from '@supabase/supabase-js'
const D = path.resolve('scripts/play/curation/runs/20261217-swap9')
for (const line of fs.readFileSync('apps/web/.env.local', 'utf8').split(/\r?\n/)) {
  const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/)
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '')
}
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })
const { data: bun, error: e1 } = await db.from('play_book_bundles').select('id,book_id,status,revision')
if (e1) throw new Error(e1.message)
const pre = ['24021eb1', 'e0cdb440', '8e715a86', '543cbe15']
const hit = bun.filter((b) => pre.some((p) => b.id.startsWith(p)) || pre.some((p) => b.book_id.startsWith(p)))
const titles = ['Knight Times', 'Feathered Friends', 'The Little Plant', 'Magic Flower', 'Egg']
const all = []
for (let from = 0; ; from += 500) {
  const { data, error } = await db.from('library_books').select('id,title,source,status,age_band,word_count,illustrations,curation_metadata').not('curation_metadata->play_slate_p500', 'is', null).range(from, from + 499)
  if (error) throw new Error(error.message)
  all.push(...data); if (data.length < 500) break
}
const active = all.filter((b) => !('excluded' in b.curation_metadata.play_slate_p500))
const ids = new Set(hit.map((h) => h.book_id))
const out = active.filter((b) => ids.has(b.id) || titles.includes(b.title)).map((b) => ({
  id: b.id, title: b.title, source: b.source, status: b.status, age_band: b.age_band, word_count: b.word_count,
  slate: b.curation_metadata.play_slate_p500, bundles: bun.filter((x) => x.book_id === b.id),
  pages: (b.illustrations ?? []).sort((a, c) => (a.idx ?? 0) - (c.idx ?? 0)).map((i) => i.alt ?? ''),
}))
fs.writeFileSync(path.join(D, 'targets.json'), JSON.stringify({ active: active.length, hit, targets: out }, null, 1))
console.log(active.length, hit.map((h) => h.id.slice(0, 8) + '>' + h.book_id.slice(0, 8)), out.map((t) => [t.id.slice(0, 8), t.title, t.status, t.slate.stage, t.slate.type, t.word_count, t.bundles.length]))
