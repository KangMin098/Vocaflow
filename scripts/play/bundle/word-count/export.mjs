// scripts/play/bundle/word-count/export.mjs
// 계약 판 8 §21·§22 준비 — play_book_bundles 전량 + 책 본문(illustrations[].alt) + 카탈로그 행을 로컬 스냅샷 JSON 으로 내린다.
// 읽기 전용(SELECT 만). 실행:
//   node --tls-max-v1.2 --env-file=<repo>/apps/web/.env.local scripts/play/bundle/word-count/export.mjs <out.json>
// 스냅샷은 책 본문을 담으므로 저장소에 커밋하지 않는다(임시 폴더에 둔다).
import fs from 'node:fs'
import { createClient } from '@supabase/supabase-js'

const out = process.argv[2]
if (!out) { console.error('사용: export.mjs <out.json>'); process.exit(2) }
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })

async function all(table, cols, filter) {
  const rows = []
  for (let from = 0; ; from += 500) {
    let q = db.from(table).select(cols).order('id').range(from, from + 499)
    if (filter) q = filter(q)
    const { data, error } = await q
    if (error) throw new Error(`${table}: ${error.message}`)
    rows.push(...data)
    if (data.length < 500) break
  }
  return rows
}

const bundles = await all('play_book_bundles', 'id, book_id, edition_id, revision, status, elements, elements_sha256')
const ids = [...new Set(bundles.map((b) => b.book_id))]
const books = []
const catalog = []
for (let i = 0; i < ids.length; i += 100) {
  const part = ids.slice(i, i + 100)
  const { data: bk, error: e1 } = await db.from('library_books').select('id, title, author, source, source_id, illustrations, curation_metadata').in('id', part)
  if (e1) throw new Error(`library_books: ${e1.message}`)
  books.push(...bk)
  const { data: ct, error: e2 } = await db.from('library_seed_catalog').select('id, source, source_id, title, author, genre, subjects, description, curation_meta, imported_book_id').in('imported_book_id', part)
  if (e2) throw new Error(`library_seed_catalog: ${e2.message}`)
  catalog.push(...ct)
}
fs.writeFileSync(out, JSON.stringify({ exported_at: new Date().toISOString(), bundles, books, catalog }))
console.log(JSON.stringify({ bundles: bundles.length, books: books.length, catalog: catalog.length, out }))
