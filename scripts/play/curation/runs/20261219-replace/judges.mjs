// scripts/play/curation/runs/20261219-replace/judges.mjs — 읽기 전용: 판정 불일치·미판정 책의 두 AI 판정 내용
import fs from 'node:fs'
import { createClient } from '@supabase/supabase-js'
for (const line of fs.readFileSync('apps/web/.env.local', 'utf8').split(/\r?\n/)) { const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/); if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '') }
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })
const pre = process.argv.slice(2)
const { data, error } = await db.from('library_books').select('id,title,age_band,curation_metadata').in('status', ['ready', 'published']).is('curation_metadata->play_slate_p500', null)
if (error) throw new Error(error.message)
for (const b of data.filter((x) => pre.some((p) => x.id.startsWith(p)))) {
  const j = b.curation_metadata.kid_judge_ai ?? b.curation_metadata.kid_judge_quality ?? b.curation_metadata.kid_judge
  console.log('##', b.id.slice(0, 8), b.title, b.age_band, JSON.stringify(j).slice(0, 900))
}
