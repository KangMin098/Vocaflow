// scripts/source-genre/genre-import.mjs
//
// 기출 갈래 판정 드레인 ③ 들여오기 — work/<run>/chunk-NN.out.json { items:[{ item_id, mode, field, register, abstraction, reason_ko }] }
//   → public.csat_item_genre 의 **비어 있는 열만** 채운다(이미 값이 있는 열은 덮지 않음 · source=judged · rubric=genre-judge-1).
// --commit 이 없으면 dry-run(수만 센다). 넣지 않는 줄은 사유별로 센다: 닫힌 값 밖 · 빈 값 · 한글 근거 없음 · 청크에 없던 문항.
// 재실행 안전: 이미 채워진 열은 need 에서 빠지므로 같은 출력을 다시 넣어도 바뀌지 않는다.
//
// 실행(cwd = D:/workspace/projects/vocaflow/main):
//   pnpm dlx tsx D:/workspace/projects/vocaflow/worktrees/Vocaflow-source-admin/scripts/source-genre/genre-import.mjs --run genre-01 [--commit]

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { flag, readJson, requireRunId, selectIn, serviceDb } from '../textbook/_bank.mjs'
import { GENRE_RUBRIC, genrePatch, genreRowProblem, missingColumns } from './_genre.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const run = requireRunId()
const commit = flag('commit')
const dir = path.join(ROOT, 'scripts/source-genre/work', run)
if (!fs.existsSync(dir)) { console.error(`없음: ${dir}`); process.exit(2) }

const db = await serviceDb()
const skip = {}
const no = (k) => void (skip[k] = (skip[k] ?? 0) + 1)
let missingOut = 0, written = 0, unchanged = 0
const at = new Date().toISOString()
for (const f of fs.readdirSync(dir).filter((x) => /^chunk-\d+\.json$/.test(x)).sort()) {
  const outFile = path.join(dir, f.replace(/\.json$/, '.out.json'))
  if (!fs.existsSync(outFile)) { missingOut++; continue }
  const inp = readJson(path.join(dir, f))
  const asked = new Set(inp.items.map((i) => i.item_id))
  const got = readJson(outFile).items ?? []
  const current = new Map((await selectIn(db, 'csat_item_genre', 'item_id, mode, field, register, words, abstraction', 'item_id', [...asked], 'item_id')).map((g) => [g.item_id, g]))
  for (const row of got) {
    if (!asked.has(row?.item_id)) { no('not_in_chunk'); continue }
    const need = missingColumns(current.get(row.item_id))
    if (!need.length) { unchanged++; continue }
    const problem = genreRowProblem(row, need)
    if (problem) { no(problem); continue }
    const patch = genrePatch(row, need)
    if (commit) {
      let q = db.from('csat_item_genre').update({ ...patch, source: 'judged', rubric: GENRE_RUBRIC, judged_at: at }).eq('item_id', row.item_id)
      for (const k of need) q = q.is(k, null)
      const { error } = await q
      if (error) throw error
    }
    written++
  }
}
console.log(JSON.stringify({ run, commit, written, unchanged, missing_out: missingOut, skipped: skip }))
