// scripts/play/curation/runs/20261219-replace/census.mjs — 읽기 전용: 상태·나이대·원천별 책 수
import fs from 'node:fs'
import { createClient } from '@supabase/supabase-js'
for (const line of fs.readFileSync('apps/web/.env.local', 'utf8').split(/\r?\n/)) { const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/); if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '') }
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })
const rows = []
for (let from = 0; ; from += 1000) {
  const { data, error } = await db.from('library_books').select('id,title,source,status,age_band,license,word_count,curation_metadata->kid_judge_ai,curation_metadata->kid_judge_quality,curation_metadata->play_slate_p500').range(from, from + 999)
  if (error) throw new Error(error.message)
  rows.push(...data); if (data.length < 1000) break
}
const c = {}
for (const r of rows) { const k = [r.status, r.age_band ?? 'null', r.play_slate_p500 ? 'slate' : '-', r.source].join('|'); c[k] = (c[k] ?? 0) + 1 }
console.log(Object.entries(c).filter(([k]) => /^(ready|published)/.test(k)).sort().map(([k, v]) => k + '=' + v).join('\n'))
const ab = {}; for (const r of rows.filter(r=>!r.play_slate_p500 && ['ready','published'].includes(r.status))) { const k = (r.age_band??'null')+'|'+((r.kid_judge_ai??r.kid_judge_quality)?.agree ?? 'nojudge'); ab[k]=(ab[k]??0)+1 }
console.log(ab)
