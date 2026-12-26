// scripts/source-genre/register-import.mjs
//
// 원장 구간 register 다시 붙이기 ③ 들여오기 — work/<run>/chunk-NN.out.json { items:[{ item_id, register, reason_ko }] } → public.source_span_register.
// 넣는 줄: 청크에 낸 구간 · 닫힌 값 · 한글 근거 · **지금 구간 해시가 청크의 해시와 같은 것만**. 건너뛴 수를 사유별로 찍는다.
// 재실행 안전: span_id 가 이미 있으면 넣지 않는다(덮지 않음 · already_loaded 로 셈). --commit 이 없으면 dry-run.
//
// 실행(cwd = D:/workspace/projects/vocaflow/main):
//   pnpm dlx tsx D:/workspace/projects/vocaflow/worktrees/Vocaflow-source-admin/scripts/source-genre/register-import.mjs --run register-01 [--commit]

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { flag, readJson, requireRunId, selectIn, serviceDb } from '../textbook/_bank.mjs'
import { registerRowProblem } from './_register.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const run = requireRunId()
const commit = flag('commit')
const dir = path.join(ROOT, 'scripts/source-genre/work', run)
if (!fs.existsSync(dir)) { console.error(`없음: ${dir}`); process.exit(2) }

const db = await serviceDb()
const skip = {}
const no = (k) => void (skip[k] = (skip[k] ?? 0) + 1)
let missingOut = 0, written = 0
const at = new Date().toISOString()
for (const f of fs.readdirSync(dir).filter((x) => /^chunk-\d+\.json$/.test(x)).sort()) {
  const outFile = path.join(dir, f.replace(/\.json$/, '.out.json'))
  if (!fs.existsSync(outFile)) { missingOut++; continue }
  const want = new Map(readJson(path.join(dir, f)).items.map((i) => [i.item_id, i.span_content_sha256]))
  const current = new Map((await selectIn(db, 'source_ledger_span', 'id, span_content_sha256', 'id', [...want.keys()])).map((s) => [s.id, s.span_content_sha256]))
  const loaded = new Set((await selectIn(db, 'source_span_register', 'span_id', 'span_id', [...want.keys()], 'span_id')).map((r) => r.span_id))
  const rows = []
  const seen = new Set()
  for (const row of readJson(outFile).items ?? []) {
    const problem = registerRowProblem(row, want, current)
    if (problem) { no(problem); continue }
    if (seen.has(row.item_id)) { no('duplicate_in_out'); continue }
    seen.add(row.item_id)
    if (loaded.has(row.item_id)) { no('already_loaded'); continue }
    rows.push({ span_id: row.item_id, span_content_sha256: want.get(row.item_id), register: row.register, reason_ko: row.reason_ko.trim(), run_id: run, judged_at: at })
  }
  if (commit && rows.length) {
    const { error } = await db.from('source_span_register').upsert(rows, { onConflict: 'span_id', ignoreDuplicates: true })
    if (error) throw error
  }
  written += rows.length
}
console.log(JSON.stringify({ run, commit, written, missing_out: missingOut, skipped: skip }))
