// scripts/play/curation/runs/20261217-swap9/peek.mjs — 읽기 전용: 후보 책 본문 출력 (인자: id 접두들)
import fs from 'node:fs'
import { createClient } from '@supabase/supabase-js'
for (const line of fs.readFileSync('apps/web/.env.local', 'utf8').split(/\r?\n/)) {
  const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/)
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '')
}
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })
const pool = JSON.parse(fs.readFileSync('scripts/play/curation/runs/20261217-swap9/pool.json', 'utf8'))
for (const pre of process.argv.slice(2)) {
  const id = pool.find((p) => p.id.startsWith(pre)).id
  const { data } = await db.from('library_books').select('title,illustrations,curation_metadata').eq('id', id).single()
  console.log('=====', pre, data.title, JSON.stringify(data.curation_metadata?.kid_judge_ai?.claude?.verdict), JSON.stringify(data.curation_metadata?.kid_judge_ai?.codex?.verdict))
  console.log((data.illustrations ?? []).sort((a, c) => (a.idx ?? 0) - (c.idx ?? 0)).map((i) => i.alt ?? '').join(' / ').slice(0, 1800))
}
