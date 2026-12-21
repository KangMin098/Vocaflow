// scripts/play/usage/walk-export.mjs
// 그림 산책 쓰임 판정용 청크(보완 2026-12-21 저녁) — 글 없는 책은 쪽 글이 없어 판정자가 그림을 봐야 한다.
// 쓰임 초안 walk 가 draft 인 책(인자로 준 book_id 들)의 쪽 그림을 우리 저장소(book-reader-assets)에서 받아 out-dir 에 두고,
// merge-apply.mjs 가 읽는 청크 꼴(chunk-01.json · draft 는 walk 한 칸)로 쓴다. DB 는 읽기만 · 재실행 안전(있는 그림은 다시 받지 않음).
//   node --env-file=<repo>/apps/web/.env.local --tls-max-v1.2 scripts/play/usage/walk-export.mjs <out-dir(저장소 밖)> <book_id>...
import fs from 'node:fs'
import path from 'node:path'
import { createClient } from '@supabase/supabase-js'

const [outDir, ...ids] = process.argv.slice(2)
if (!outDir || !ids.length) { console.error('사용: walk-export.mjs <out-dir> <book_id>...'); process.exit(2) }
const url = process.env.NEXT_PUBLIC_SUPABASE_URL
const db = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })
const ownAssets = `${url}/storage/v1/object/public/book-reader-assets/`

const { data: books, error } = await db.from('library_books').select('id,title,illustrations').in('id', ids)
if (error) throw new Error(error.message)
const { data: cats, error: e2 } = await db.from('library_seed_catalog').select('id,imported_book_id,curation_meta').in('imported_book_id', ids)
if (e2) throw new Error(e2.message)
const { data: bundles, error: e3 } = await db.from('play_book_bundles').select('book_id,revision,elements').is('edition_id', null).in('book_id', ids).order('revision', { ascending: false })
if (e3) throw new Error(e3.message)

const rows = []
for (const b of books) {
  const c = cats.find((x) => x.imported_book_id === b.id)
  const u = c?.curation_meta?.play_usage
  if (!u?.walk || u.walk.status !== 'draft') { console.error(`건너뜀(walk 초안 아님): ${b.title}`); continue }
  const el = bundles.find((x) => x.book_id === b.id)?.elements ?? {}
  const dir = path.join(outDir, b.id)
  fs.mkdirSync(dir, { recursive: true })
  const pages = []
  for (const [i, p] of (Array.isArray(b.illustrations) ? b.illustrations : []).entries()) {
    if (typeof p?.url !== 'string' || !p.url.startsWith(ownAssets)) continue // 우리 저장소 그림만
    const file = path.join(dir, `page-${String(i).padStart(2, '0')}${path.extname(new URL(p.url).pathname) || '.jpg'}`)
    if (!fs.existsSync(file)) {
      const r = await fetch(p.url)
      if (!r.ok) throw new Error(`그림 받기 실패 ${r.status} ${b.title} ${i}`)
      fs.writeFileSync(file, Buffer.from(await r.arrayBuffer()))
    }
    pages.push({ page: i, text: typeof p?.alt === 'string' ? p.alt : '', image: file })
  }
  rows.push({
    book_id: b.id, catalog_id: c.id, title: b.title,
    island: Number.isInteger(Number(el.level)) ? Number(el.level) : null, word_count: 0,
    drafted_at: u.drafted_at ?? null,
    draft: { walk: { bands: u.walk.bands, mode: u.walk.mode ?? null, status: u.walk.status, reason: u.walk.reason ?? null } },
    pages,
  })
}
fs.writeFileSync(path.join(outDir, 'chunk-01.json'), JSON.stringify({ chunk: 1, books: rows }, null, 1))
console.log(JSON.stringify({ books: rows.length, pages: rows.reduce((a, r) => a + r.pages.length, 0), outDir }))
