// scripts/source-genre/structure-import.mjs
//
// W6 구조 요건 판정 들여오기 — work/<run>/struct-chunk-NN.out.json { items:[{ item_id, item_type, met, missing, unsure, reason_ko }] } → public.source_span_structure.
// 넣는 줄: 청크에 낸 구간 · 같은 유형 · 닫힌 코드(14)만 · 청크의 codes 를 모두 답함 · 한글 근거 · **지금 구간 해시가 청크의 해시와 같은 것만**. 건너뛴 수를 사유별로 찍는다.
// 재실행 안전: (span_id, item_type) 이 이미 있으면 넣지 않는다(덮지 않음 · already_loaded). --commit 이 없으면 dry-run.
//
// 실행(cwd = D:/workspace/projects/vocaflow/main):
//   pnpm dlx tsx D:/workspace/projects/vocaflow/worktrees/Vocaflow-source-admin/scripts/source-genre/structure-import.mjs --run genre-<무리> [--commit]

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { flag, readJson, requireRunId, selectIn, serviceDb } from '../textbook/_bank.mjs'
import { structureRowProblem } from '../source-order/_order-fit.mjs'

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
for (const f of fs.readdirSync(dir).filter((x) => /^struct-chunk-\d+\.json$/.test(x)).sort()) {
  const outFile = path.join(dir, f.replace(/\.json$/, '.out.json'))
  if (!fs.existsSync(outFile)) { missingOut++; continue }
  const want = new Map(readJson(path.join(dir, f)).items.map((i) => [i.item_id, { sha: i.span_content_sha256, item_type: i.item_type, codes: i.codes }]))
  const current = new Map((await selectIn(db, 'source_ledger_span', 'id, span_content_sha256', 'id', [...want.keys()])).map((s) => [s.id, s.span_content_sha256]))
  const loaded = new Set((await selectIn(db, 'source_span_structure', 'id, span_id, item_type', 'span_id', [...want.keys()])).map((r) => `${r.span_id}:${r.item_type}`))
  const rows = []
  const seen = new Set()
  for (const row of readJson(outFile).items ?? []) {
    const problem = structureRowProblem(row, want, current)
    if (problem) { no(problem); continue }
    const k = `${row.item_id}:${row.item_type}`
    if (seen.has(k)) { no('duplicate_in_out'); continue }
    seen.add(k)
    if (loaded.has(k)) { no('already_loaded'); continue }
    rows.push({ span_id: row.item_id, span_content_sha256: want.get(row.item_id).sha, item_type: row.item_type, met: row.met ?? [], missing: row.missing ?? [], unsure: row.unsure ?? [], reason_ko: row.reason_ko.trim(), run_id: run, judged_at: at })
  }
  if (commit && rows.length) {
    const { error } = await db.from('source_span_structure').upsert(rows, { onConflict: 'span_id,item_type', ignoreDuplicates: true })
    if (error) throw error
  }
  written += rows.length
}
console.log(JSON.stringify({ run, commit, written, missing_out: missingOut, skipped: skip }))
