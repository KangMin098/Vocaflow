// scripts/play/bundle/review/20261217-ai/sample-export.mjs
// 활성 500 슬레이트 책의 최신 draft 꾸러미에서 단계(0~4)×유형(story/info) 층화 표본을 뽑아 청크로 쓴다(SELECT 만).
// 결정적 표본: 칸마다 book_id 의 sha256 순서로 앞에서 k권. 이번 세션 제작 2권은 뺀다(제작자 ≠ 검수자).
// 실행: node --tls-max-v1.2 scripts/play/bundle/review/20261217-ai/sample-export.mjs
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { createClient } from '@supabase/supabase-js'
const D = path.resolve('scripts/play/bundle/review/20261217-ai')
for (const line of fs.readFileSync('apps/web/.env.local', 'utf8').split(/\r?\n/)) {
  const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/)
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '')
}
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })
const SKIP = new Set(['4922e16a-0030-4027-afeb-4843e414758a', 'ce7fe65c-ca85-444d-ba99-61c9dab36354'])
const books = []
for (let from = 0; ; from += 200) {
  const { data, error } = await db.from('library_books').select('id,title,age_band,illustrations,curation_metadata').not('curation_metadata->play_slate_p500', 'is', null).range(from, from + 199)
  if (error) throw new Error(error.message)
  books.push(...data)
  if (data.length < 200) break
}
const active = books.filter((b) => !('excluded' in b.curation_metadata.play_slate_p500))
const { data: rows, error } = await db.from('play_book_bundles').select('id,book_id,revision,status,elements').is('edition_id', null)
if (error) throw new Error(error.message)
const latest = new Map()
for (const r of rows) if ((latest.get(r.book_id)?.revision ?? -1) < r.revision) latest.set(r.book_id, r)
const withB = active.filter((b) => latest.has(b.id) && !SKIP.has(b.id))
const h = (s) => crypto.createHash('sha256').update(s).digest('hex')
const cells = {}
for (const b of withB) { const s = b.curation_metadata.play_slate_p500; const k = `${s.stage}-${s.type === 'story' ? 'story' : 'info'}`; (cells[k] ??= []).push(b) }
const K = 8
const pick = []
for (const [k, arr] of Object.entries(cells).sort()) pick.push(...arr.sort((a, c) => h(a.id).localeCompare(h(c.id))).slice(0, K))
const pages = (b) => [...(b.illustrations ?? [])].sort((a, c) => (a.idx ?? 0) - (c.idx ?? 0)).map((i, n) => ({ illustration: n, text: (i.alt ?? '').trim() }))
const items = pick.map((b) => { const x = latest.get(b.id); return { bookId: b.id, bundleId: x.id, revision: x.revision, title: b.title, slate: b.curation_metadata.play_slate_p500, pages: pages(b), elements: x.elements } })
const SIZE = 8
for (let i = 0; i < items.length; i += SIZE) fs.writeFileSync(path.join(D, `chunk-${String(i / SIZE).padStart(2, '0')}.json`), JSON.stringify({ items: items.slice(i, i + SIZE) }, null, 1) + '\n')
fs.writeFileSync(path.join(D, 'sample.json'), JSON.stringify({ active: active.length, with_bundle: withB.length + SKIP.size, cells: Object.fromEntries(Object.entries(cells).map(([k, v]) => [k, v.length])), picked: items.map((i) => ({ bookId: i.bookId, bundleId: i.bundleId, revision: i.revision, cell: `${i.slate.stage}-${i.slate.type}` })) }, null, 1) + '\n')
console.log(active.length, withB.length, Object.fromEntries(Object.entries(cells).map(([k, v]) => [k, v.length])), items.length)
