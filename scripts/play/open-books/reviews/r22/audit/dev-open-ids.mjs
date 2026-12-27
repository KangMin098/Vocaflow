// 22차: 개발 열린 책 중 문장 낭독이 있는 책 id 목록(읽기 전용) → dev-open-ids.txt
import fs from 'node:fs'
import { createRequire } from 'node:module'
const { createClient } = createRequire('D:/workspace/Vocaflow-main-serving/apps/web/package.json')('@supabase/supabase-js')
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })
const rows = []
for (let f = 0; ; f += 200) { const { data, error } = await db.from('play_book_bundles').select('book_id,revision,elements->release,elements->narration_v2').is('edition_id', null).order('revision', { ascending: false }).range(f, f + 199); if (error) throw error; rows.push(...data); if (data.length < 200) break }
const latest = new Map(); for (const r of rows) if (!latest.has(r.book_id)) latest.set(r.book_id, r)
const ids = [...latest.values()].filter((r) => r.release === 'dev' && r.narration_v2?.sentences?.some((s) => s.clear?.url || s.story?.url)).map((r) => r.book_id)
fs.writeFileSync(new URL('./dev-open-ids.txt', import.meta.url), ids.join('\n') + '\n'); console.log(ids.length)
