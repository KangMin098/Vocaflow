// scripts/play/curation/runs/20261217-quality/judge-export.mjs
// 선정표 안 age_band all/NULL 책의 쪽 글을 judge-input.json 으로 쓴다(SELECT 만). 쪽 글 규칙은 kid-curate.mjs bookPages 그대로.
// 실행: node --tls-max-v1.2 scripts/play/curation/runs/20261217-quality/judge-export.mjs
import fs from 'node:fs'
import path from 'node:path'
import { createClient } from '@supabase/supabase-js'
// kid-curate.mjs altPages/bookPages 와 같은 규칙(그 모듈은 @/ 경로 별칭 의존이라 직접 import 하지 않는다)
const altPages = (ill) => [...(ill ?? [])].sort((x, y) => (x.idx ?? 0) - (y.idx ?? 0)).map((i) => (typeof i.alt === 'string' ? i.alt : ''))
function bookPages(ill, texts) {
  const alt = altPages(ill)
  if (alt.some((t) => t.trim()) || !texts?.length) return alt
  return texts.flatMap((t) => String(t).split(/\n\s*\n/)).map((t) => t.trim()).filter(Boolean)
}

const OUT = path.resolve('scripts/play/curation/runs/20261217-quality')
for (const line of fs.readFileSync('apps/web/.env.local', 'utf8').split(/\r?\n/)) {
  const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/)
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '')
}
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })
const audit = JSON.parse(fs.readFileSync(path.join(OUT, 'audit.json'), 'utf8'))
const dupDrop = new Set(JSON.parse(fs.readFileSync(path.join(OUT, 'dup-drop.json'), 'utf8')))
const target = audit.rows.filter((r) => (r.age_band == null || r.age_band === 'all') && !dupDrop.has(r.id))
const { data: books, error } = await db.from('library_books').select('id,title,source,age_band,word_count,illustrations').in('id', target.map((r) => r.id))
if (error) throw new Error(error.message)
const out = []
for (const b of books.sort((x, y) => x.id.localeCompare(y.id))) {
  let bodies = null
  if ((b.word_count ?? 0) > 0 && !altPages(b.illustrations).some((t) => t.trim())) {
    const { data: ch } = await db.from('library_chapters_master').select('content_hash').eq('library_book_id', b.id).order('chapter_idx')
    bodies = []
    for (const c of ch ?? []) {
      const { data: cc } = await db.from('content_chunks').select('content').eq('hash', c.content_hash).single()
      if (cc) bodies.push(cc.content)
    }
  }
  out.push({ id: b.id, title: b.title, source: b.source, age_band: b.age_band, word_count: b.word_count, pages: bookPages(b.illustrations, bodies) })
}
fs.writeFileSync(path.join(OUT, 'judge-input.json'), JSON.stringify(out, null, 1))
console.log(out.length, out.map((x) => x.pages.filter((p) => p.trim()).length).join(','))
