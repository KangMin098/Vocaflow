// scripts/segment/o5-swap/apply.mjs — O5 낱말 교체안(part-a/b/c.json)을 개발 DB 본문에 반영한다.
//   node --tls-max-v1.2 scripts/segment/o5-swap/apply.mjs            # dry-run(기본) — 해시 대조·바뀔 편수만
//   node --tls-max-v1.2 scripts/segment/o5-swap/apply.mjs --commit   # 백업 jsonl → 덮어쓰기 → ids 파일
// 기존 초안 본문 덮어쓰기라 사용자 대화 승인 뒤에만 --commit (검수 판정 2026-12-05 19:35 · 2번).
// 안전: 교체안을 만들 때의 content_hash 와 지금 DB 값이 다르면 건너뛴다(그사이 누가 고쳤다). 발행 글은 건너뛴다.
// 되돌리기: backup-<ts>.jsonl 의 content·content_hash·word_count 를 같은 id 에 되쓴 뒤 reprocess·coverage 재계산.
// 그 뒤: pnpm dlx tsx scripts/acp/reprocess.mjs --ids-file <ids 파일> --commit → compute_article_coverage → original-gates.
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

const dir = 'scripts/segment/o5-swap'
const commit = process.argv.includes('--commit')
const proposals = fs
  .readdirSync(dir)
  .filter((f) => /^part-[a-z]\.json$/.test(f))
  .flatMap((f) => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')))

const ids = proposals.map((p) => p.id)
const rows = []
for (let i = 0; i < ids.length; i += 100) {
  const { data, error } = await db.from('library_articles').select('id, status, content, content_hash, word_count').in('id', ids.slice(i, i + 100))
  if (error) throw error
  rows.push(...data)
}
const sha = (s) => crypto.createHash('sha256').update(s).digest('hex')

const plan = []
const skipped = []
for (const p of proposals) {
  const row = rows.find((r) => r.id === p.id)
  if (!row) { skipped.push([p.id, 'DB 행 없음']); continue }
  if (row.status === 'published') { skipped.push([p.id, '발행 글']); continue }
  if (row.content_hash !== p.content_hash) { skipped.push([p.id, '해시 불일치 — 교체안 이후 본문이 바뀜']); continue }
  const content = repaginate(String(p.new_content).trim())
  if (content === row.content) { skipped.push([p.id, '바뀔 것 없음']); continue }
  plan.push({ row, content })
}
console.log(`교체안 ${proposals.length} · 반영할 것 ${plan.length} · 건너뜀 ${skipped.length}`)
for (const [id, why] of skipped) console.log(`  - ${id}: ${why}`)
if (!commit) { console.log('dry-run — DB 쓰기 0. --commit 은 사용자 승인 뒤.'); process.exit(0) }

const ts = new Date().toISOString().replace(/[:.]/g, '-')
fs.writeFileSync(path.join(dir, `backup-${ts}.jsonl`), plan.map((p) => JSON.stringify(p.row)).join('\n') + '\n')
for (const p of plan) {
  const { error } = await db
    .from('library_articles')
    .update({ content: p.content, content_hash: sha(p.content), word_count: p.content.split(/\s+/).filter(Boolean).length })
    .eq('id', p.row.id)
  if (error) throw error
}
const idsFile = path.join(dir, `updated-ids-${ts}.txt`)
fs.writeFileSync(idsFile, plan.map((p) => p.row.id).join('\n') + '\n')
console.log(`썼다 ${plan.length}편 · 백업 backup-${ts}.jsonl · ids ${idsFile}`)
