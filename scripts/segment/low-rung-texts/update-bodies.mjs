// scripts/segment/low-rung-texts/update-bodies.mjs — 이미 적재한 낮은 칸 글의 본문을 import 청크 본문으로 바꾼다.
//   node --tls-max-v1.2 scripts/segment/low-rung-texts/update-bodies.mjs --source-ids a,b,...   # 미리보기
//   node --tls-max-v1.2 scripts/segment/low-rung-texts/update-bodies.mjs --source-ids a,b,... --commit
// 덮어쓰기라 사용자 승인 대상이다(2026-12-05 승인: 다시 쓴 9편). 바꾸기 전 행을 backup-<ts>.jsonl 로 남긴다.
// 그 뒤: reprocess.mjs --ids-file <이 스크립트가 쓴 ids 파일> --commit → compute_article_coverage.
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

import { repaginate } from '../../textbook/repaginate.mjs'

for (const f of ['apps/web/.env.local', '.env.local']) {
  try {
    for (const line of fs.readFileSync(path.resolve(f), 'utf8').split('\n')) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/)
      if (m && !process.env[m[1]]) process.env[m[1]] = m[2].trim().replace(/^["']|["']$/g, '')
    }
  } catch {}
}
const { createClient } = await import(pathToFileURL(path.resolve('node_modules/@supabase/supabase-js/dist/index.mjs')).href)
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })

const si = process.argv.indexOf('--source-ids')
if (si < 0) throw new Error('--source-ids 가 필요하다')
const wanted = process.argv[si + 1].split(',').map((s) => s.trim()).filter(Boolean)
const commit = process.argv.includes('--commit')
const dir = 'scripts/segment/low-rung-texts'

const next = new Map()
for (const v of ['v0', 'v1', 'v2']) {
  for (const r of JSON.parse(fs.readFileSync(path.join(dir, 'import', v, 'chunk-01.out.json'), 'utf8'))) next.set(r.source_id, r)
}

const { data: rows, error } = await db
  .from('library_articles')
  .select('id, source_id, status, content, content_hash, word_count')
  .in('source_id', wanted)
if (error) throw error
const sha = (s) => crypto.createHash('sha256').update(s).digest('hex')

const plan = []
for (const sid of wanted) {
  const row = rows.find((r) => r.source_id === sid)
  const n = next.get(sid)
  if (!row || !n) { console.log(`건너뜀 ${sid}: ${!row ? 'DB 행 없음' : '청크에 없음'}`); continue }
  if (row.status === 'published') { console.log(`건너뜀 ${sid}: 발행 글`); continue }
  const content = repaginate(String(n.content).trim())
  if (content === row.content) { console.log(`같음 ${sid}`); continue }
  plan.push({ row, content })
  console.log(`바꿈 ${sid}: ${row.word_count}어 → ${content.split(/\s+/).filter(Boolean).length}어`)
}

if (!commit) { console.log(`미리보기 — 바꿀 것 ${plan.length}편. --commit 을 붙이면 쓴다.`); process.exit(0) }

const ts = new Date().toISOString().replace(/[:.]/g, '-')
fs.writeFileSync(path.join(dir, `backup-${ts}.jsonl`), plan.map((p) => JSON.stringify(p.row)).join('\n') + '\n')
for (const p of plan) {
  const { error: e } = await db
    .from('library_articles')
    .update({ content: p.content, content_hash: sha(p.content), word_count: p.content.split(/\s+/).filter(Boolean).length })
    .eq('id', p.row.id)
  if (e) throw e
}
const idsFile = path.join(dir, `updated-ids-${ts}.txt`)
fs.writeFileSync(idsFile, plan.map((p) => p.row.id).join('\n') + '\n')
console.log(`썼다 ${plan.length}편 · 백업 backup-${ts}.jsonl · ids ${idsFile}`)
