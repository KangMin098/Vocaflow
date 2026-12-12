// scripts/segment/act7/publish-passed.mjs
//
// original-gates --commit 의 --out 결과에서 O 묶음 통과 글만 한 행씩 발행한다.
//   status='published' 와 published_at=now() 를 같은 update 로 쓴다 · 오류는 행마다 적는다.
//   발행한 id → scripts/segment/act7/v<칸>/published-ids.txt (이미 발행된 것도 포함해 다시 쓴다).
// 재실행 안전: status='ready' 인 행만 바꾼다.
//
// 실행: node --tls-max-v1.2 scripts/segment/act7/publish-passed.mjs <칸> <gates-out.json> [--commit]

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { loadEnv } from '../../textbook/volume-pool.mjs'

const here = path.dirname(fileURLToPath(import.meta.url))
process.chdir(path.resolve(here, '../../..'))
const rung = Number(process.argv[2])
const outPath = process.argv[3]
const commit = process.argv.includes('--commit')
if (!Number.isInteger(rung) || !outPath) throw new Error('사용법: publish-passed.mjs <칸> <gates-out.json> [--commit]')
loadEnv()
const { createClient } = await import('@supabase/supabase-js')
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY)

const ids = new Set(fs.readFileSync(path.join(here, `v${rung}`, 'ids.txt'), 'utf8').split(/\s+/).filter(Boolean))
const gates = JSON.parse(fs.readFileSync(outPath, 'utf8'))
let passed = (gates.items ?? []).filter((i) => i.pass === true && ids.has(i.id))
const published = []
const errors = []
// --max-rv N: DB readable_from_v 가 N 을 넘는 글은 발행하지 않고 보류로 적는다(결정 대기).
const mi = process.argv.indexOf('--max-rv')
if (mi >= 0) {
  const maxRv = Number(process.argv[mi + 1])
  const { data: rv, error: rvErr } = await db.from('library_articles').select('id, readable_from_v').in('id', passed.map((i) => i.id))
  if (rvErr) throw new Error('readable_from_v 조회 실패: ' + rvErr.message)
  const over = new Set(rv.filter((r) => !(r.readable_from_v <= maxRv)).map((r) => r.id))
  for (const i of passed.filter((p) => over.has(p.id))) console.log(`  보류(readable_from_v > ${maxRv}) ${i.id} ${i.title}`)
  passed = passed.filter((p) => !over.has(p.id))
}
for (const it of passed) {
  if (!commit) { console.log(`  (dry) ${it.id} ${it.title}`); continue }
  const { data, error } = await db
    .from('library_articles')
    .update({ status: 'published', published_at: new Date().toISOString() })
    .eq('id', it.id)
    .eq('status', 'ready')
    .select('id')
  if (error) { errors.push(`${it.id} ${it.title}: ${error.message}`); continue }
  if (!data?.length) {
    const { data: cur } = await db.from('library_articles').select('status').eq('id', it.id).single()
    if (cur?.status === 'published') published.push(it.id)
    else errors.push(`${it.id} ${it.title}: 바뀐 행 0 (status=${cur?.status})`)
    continue
  }
  published.push(it.id)
}
if (commit) fs.writeFileSync(path.join(here, `v${rung}`, 'published-ids.txt'), published.join('\n') + (published.length ? '\n' : ''))
console.log(`V${rung}: 통과 ${passed.length} · 발행 ${published.length} · 오류 ${errors.length}${commit ? '' : ' (dry-run)'}`)
for (const e of errors) console.log('  ✗ ' + e)
