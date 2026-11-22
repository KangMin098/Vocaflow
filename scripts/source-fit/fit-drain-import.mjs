// scripts/source-fit/fit-drain-import.mjs
//
// 유형 적합 표시 드레인 ③ 들여오기 — work/<run>/chunk-NN.out.json → public.source_span_fit.
// --commit 이 없으면 dry-run(수만 센다). 넣지 않는 줄: 빈 reason_ko · 한글 없는 reason · 구간 본문에 없는 anchor_en ·
//   함축 yes 인데 anchor 없음 · 지금 구간 해시와 다름 · 모르는 구간. 건너뛴 수를 사유별로 찍는다.
// 재실행 안전: (span_id, type, rubric) 이 이미 있으면 넣지 않는다(덮지 않음 — 새 판정은 새 rubric).
//
// 실행:
//   pnpm dlx tsx --env-file=apps/web/.env.local scripts/source-fit/fit-drain-import.mjs --run fit-impl-01 [--commit]

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

import { flag, readJson, requireRunId, selectIn, serviceDb } from '../textbook/_bank.mjs'
import { fitRowProblem } from './_fit.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const L = await import(pathToFileURL(path.join(ROOT, 'packages/library-pipeline/src/textbook/ledger-line.ts')).href)

const run = requireRunId()
const commit = flag('commit')
const dir = path.join(ROOT, 'scripts/source-fit/work', run)
if (!fs.existsSync(dir)) { console.error(`없음: ${dir}`); process.exit(2) }

const pairs = fs.readdirSync(dir).filter((f) => /^chunk-\d+\.json$/.test(f)).sort().map((f) => ({ f, out: f.replace(/\.json$/, '.out.json') }))
const db = await serviceDb()
const skip = {}
const no = (k) => void (skip[k] = (skip[k] ?? 0) + 1)
const rows = []
let missingOut = 0
for (const { f, out } of pairs) {
  const inp = readJson(path.join(dir, f))
  if (!fs.existsSync(path.join(dir, out))) { missingOut++; continue }
  const got = readJson(path.join(dir, out))
  const ids = inp.spans.map((s) => s.span_id)
  const spans = await selectIn(db, 'source_ledger_span', 'id, ledger_id, para_from, para_to, sentence_from, sentence_to, span_content_sha256', 'id', ids)
  const ledger = new Map((await selectIn(db, 'source_ledger', 'id, article_id', 'id', [...new Set(spans.map((s) => s.ledger_id))])).map((l) => [l.id, l]))
  const arts = new Map((await selectIn(db, 'library_articles', 'id, content', 'id', [...new Set([...ledger.values()].map((l) => l.article_id))])).map((a) => [a.id, a]))
  const current = new Map(spans.map((s) => [s.id, { sha: s.span_content_sha256, text: L.ledgerSpanText(arts.get(ledger.get(s.ledger_id)?.article_id)?.content ?? '', s) }]))
  const inChunk = new Set(ids)
  for (const r of got?.rows ?? []) {
    if (!inChunk.has(r?.span_id)) { no('chunk_mismatch'); continue }
    const p = fitRowProblem(r, { type: inp.type, current })
    if (p) { no(p); continue }
    rows.push({ span_id: r.span_id, type: inp.type, fits: r.fits, reason_ko: r.reason_ko.trim(), anchor_en: r.anchor_en?.trim() || null,
      span_content_sha256: r.span_content_sha256, rubric: inp.rubric, run_id: run })
  }
}
// 같은 (span,type,rubric) 이 이미 있으면 뺀다.
const have = new Set((await selectIn(db, 'source_span_fit', 'id, span_id, type, rubric', 'span_id', [...new Set(rows.map((r) => r.span_id))])).map((x) => `${x.span_id}|${x.type}|${x.rubric}`))
const seen = new Set()
const fresh = rows.filter((r) => {
  const k = `${r.span_id}|${r.type}|${r.rubric}`
  if (have.has(k)) return (no('already_in_db'), false)
  if (seen.has(k)) return (no('duplicate_in_files'), false)
  seen.add(k)
  return true
})
if (commit) {
  for (let i = 0; i < fresh.length; i += 200) {
    const { error } = await db.from('source_span_fit').insert(fresh.slice(i, i + 200))
    if (error) throw new Error(`source_span_fit insert: ${error.message}`)
  }
}
const by = fresh.reduce((m, r) => ((m[r.fits] = (m[r.fits] ?? 0) + 1), m), {})
console.log(JSON.stringify({ run, mode: commit ? 'commit' : 'dry-run', chunks: pairs.length, missing_out: missingOut, insert: fresh.length, fits: by, skipped: skip }, null, 2))
