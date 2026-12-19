// scripts/play/curation/runs/20261219-replace/peek.mjs — 읽기 전용: 책 하나의 권리 기록·출처 표기·시드 권리 (인자: id 접두)
import fs from 'node:fs'
import { createClient } from '@supabase/supabase-js'
for (const line of fs.readFileSync('apps/web/.env.local', 'utf8').split(/\r?\n/)) { const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/); if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '') }
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })
const t = JSON.parse(fs.readFileSync('scripts/play/curation/runs/20261219-replace/targets.json', 'utf8')).targets
for (const pre of process.argv.slice(2)) {
  const id = t.find((x) => x.id?.startsWith(pre))?.id
  const { data: b } = await db.from('library_books').select('title,author,source_url,license,curation_metadata->rights,curation_metadata->attribution').eq('id', id).single()
  const { data: s } = await db.from('library_seed_catalog').select('title,curation_meta->rights,curation_meta->credit').eq('imported_book_id', id)
  console.log('=====', pre, JSON.stringify(b, null, 0).slice(0, 1500))
  console.log('seed', JSON.stringify(s).slice(0, 800))
}
