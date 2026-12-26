// scripts/source-genre/origins-import.mjs
//
// 기출 원천 서지 종류 판정 ③ 들여오기 — work/<run>/chunk-NN.out.json { items:[{ item_id, field, source_kind, audience_level, oa_status, reason_ko }] }
// → knowledge_csat_origins 의 **지금 비어 있는 열만** 채운다(기존 값을 덮지 않음 · 갱신 조건에도 is null 을 건다).
// 청크에 낸 행 · 닫힌 값 · 한글 근거만. 건너뛴 수를 사유별로 찍는다. 재실행 안전(이미 찬 열은 already_filled 로 셈). --commit 이 없으면 dry-run.
// 전제: 마이그레이션 20261122220000(새 열)이 적용돼 있어야 한다 — 없으면 멈춘다.
//
// 실행(cwd = D:/workspace/projects/vocaflow/main):
//   pnpm dlx tsx D:/workspace/projects/vocaflow/worktrees/Vocaflow-source-admin/scripts/source-genre/origins-import.mjs --run origins-01 [--commit]

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { flag, readJson, requireRunId, selectIn, serviceDb } from '../textbook/_bank.mjs'
import { ORIGIN_COLUMNS, originPatch, originRowProblem } from './_origins.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const run = requireRunId()
const commit = flag('commit')
const dir = path.join(ROOT, 'scripts/source-genre/work', run)
if (!fs.existsSync(dir)) { console.error(`없음: ${dir}`); process.exit(2) }

const db = await serviceDb()
const skip = {}
const no = (k) => void (skip[k] = (skip[k] ?? 0) + 1)
let missingOut = 0, written = 0, columns = 0
const at = new Date().toISOString()
for (const f of fs.readdirSync(dir).filter((x) => /^chunk-\d+\.json$/.test(x)).sort()) {
  const outFile = path.join(dir, f.replace(/\.json$/, '.out.json'))
  if (!fs.existsSync(outFile)) { missingOut++; continue }
  const needOf = new Map(readJson(path.join(dir, f)).items.map((i) => [i.item_id, i.need]))
  const current = new Map((await selectIn(db, 'knowledge_csat_origins', `passage_sha256, ${ORIGIN_COLUMNS.join(', ')}`, 'passage_sha256', [...needOf.keys()], 'passage_sha256')).map((r) => [r.passage_sha256, r]))
  const seen = new Set()
  for (const row of readJson(outFile).items ?? []) {
    const need = needOf.get(row?.item_id)
    if (!need) { no('not_in_chunk'); continue }
    const problem = originRowProblem(row, need)
    if (problem) { no(problem); continue }
    if (seen.has(row.item_id)) { no('duplicate_in_out'); continue }
    seen.add(row.item_id)
    if (!current.has(row.item_id)) { no('row_missing'); continue }
    const patch = originPatch(row, need, current.get(row.item_id))
    if (!patch) { no('already_filled'); continue }
    if (commit) {
      // 열마다 따로 is null 조건으로 — 사이에 다른 쪽이 채운 열을 덮지 않는다.
      for (const [k, v] of Object.entries(patch)) {
        const { error } = await db.from('knowledge_csat_origins').update({ [k]: v, kind_run_id: run, kind_judged_at: at }).eq('passage_sha256', row.item_id).is(k, null)
        if (error) throw error
      }
    }
    written++
    columns += Object.keys(patch).length
  }
}
console.log(JSON.stringify({ run, commit, written_rows: written, written_columns: columns, missing_out: missingOut, skipped: skip }))
