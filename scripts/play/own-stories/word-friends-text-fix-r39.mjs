// scripts/play/own-stories/word-friends-text-fix-r39.mjs
// 39차 ③ 글 고칠 책 — 「The Sea and the Snow」 의 my son → my friend (말벗을 부모로 만드는 말).
// 「I Am a Bee」 는 Mub 그림이 꿀벌로 정해져 모순이 사라졌다 → 고치지 않는다.
// 대상: library_books 한 줄 · play_book_bundles(같은 책) 의 문자열 잎만. 지우지 않는다. 앞 값을 backup 파일로 남긴다.
// 실행: node --env-file=<main>/apps/web/.env.local --tls-max-v1.2 <this> [--commit]   (재실행 안전: 고칠 것이 없으면 0)
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
const require = createRequire(path.resolve('apps/web/package.json'))
const { createClient } = require('@supabase/supabase-js')
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })
const BOOK = '746b9ae3-60fe-467c-9dc8-160f12c363c7'
const commit = process.argv.includes('--commit')
const OUT = 'scripts/play/own-stories/r39-text-fix'
fs.mkdirSync(OUT, { recursive: true })

const fix = (s) => s.replace(/\bmy son\b/g, 'my friend').replace(/\bMy son\b/g, 'My friend')
function walk(v, hits, p = '') {
  if (typeof v === 'string') { const n = fix(v); if (n !== v) hits.push({ path: p, from: v.slice(0, 120), to: n.slice(0, 120) }); return n }
  if (Array.isArray(v)) return v.map((x, i) => walk(x, hits, `${p}[${i}]`))
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, walk(x, hits, `${p}.${k}`)]))
  return v
}
const report = { commit, book: BOOK, rows: [] }
const { data: book, error: e1 } = await db.from('library_books').select('*').eq('id', BOOK).single()
if (e1) throw e1
const { data: bundles, error: e2 } = await db.from('play_book_bundles').select('id, revision, elements').eq('book_id', BOOK)
if (e2) throw e2
if (!fs.existsSync(`${OUT}/backup.json`)) fs.writeFileSync(`${OUT}/backup.json`, JSON.stringify({ book, bundles }, null, 1))

const bh = []; const nb = walk(book, bh)
const patch = {}; for (const k of Object.keys(book)) if (JSON.stringify(nb[k]) !== JSON.stringify(book[k])) patch[k] = nb[k]
report.rows.push({ table: 'library_books', id: BOOK, columns: Object.keys(patch), hits: bh })
if (commit && Object.keys(patch).length) { const { error } = await db.from('library_books').update(patch).eq('id', BOOK); if (error) throw error }
for (const b of bundles) {
  const h = []; const el = walk(b.elements, h)
  report.rows.push({ table: 'play_book_bundles', id: b.id, revision: b.revision, hits: h })
  if (commit && h.length) { const { error } = await db.from('play_book_bundles').update({ elements: el }).eq('id', b.id); if (error) throw error }
}
fs.writeFileSync(`${OUT}/report${commit ? '' : '-dry'}.json`, JSON.stringify(report, null, 1))
console.log(JSON.stringify(report.rows.map((r) => ({ t: r.table, n: r.hits.length, paths: r.hits.map((x) => x.path) }))))
