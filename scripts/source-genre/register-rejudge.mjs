// scripts/source-genre/register-rejudge.mjs
//
// 이미 적재된 source_span_register 행의 register 다시 판정(2026-11-23 · 앞 ~330자만 보고 매긴 W 넣기 · 순서 무리 — 표본 감사 일치 55%).
// 행은 지우지 않고 값만 바꾼다.
//   export --runs a,b,… : 그 run_id 를 가진 행의 구간 **본문 전체**를 work/<run>/chunk-NN.json 으로(청크당 16구간).
//       지금 register 값은 넣지 않는다(눈가림). 기준은 docs/source-admin/GENRE_RULES.md register 절을 가리키기만 한다.
//       지금 행 해시 ≠ 구간 해시면 내지 않고 센다. 재실행 안전 — 같은 폴더 청크에 이미 낸 구간은 다시 내지 않는다(번호 이어 붙임).
//   import [--commit] : chunk-NN.out.json { items:[{ item_id, register, reason_ko }] } → 다르면 register 교체 + reason_ko 앞 「[이전 X]」 ·
//       같으면 run_id 만 바꿈. run_id = 이 run. 구간 해시 · 행 해시가 청크와 다르면 건너뛰고 센다. 이미 이 run 으로 바뀐 행은 건너뜀(재실행 안전).
//       --commit 이 없으면 dry-run.
//
// 실행(cwd = D:/workspace/projects/vocaflow/main):
//   pnpm dlx tsx D:/workspace/projects/vocaflow/worktrees/Vocaflow-source-admin/scripts/source-genre/register-rejudge.mjs export --runs genre-order-012809c6,… [--run register-rejudge-01]
//   pnpm dlx tsx D:/workspace/projects/vocaflow/worktrees/Vocaflow-source-admin/scripts/source-genre/register-rejudge.mjs import [--run register-rejudge-01] [--commit]

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

import { arg, flag, readJson, selectIn, serviceDb, writeJson } from '../textbook/_bank.mjs'
import { chunkList } from './_genre.mjs'
import { registerRowProblem, rejudgePatch, REGISTERS } from './_register.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const mode = process.argv[2]
if (!['export', 'import'].includes(mode)) { console.error('첫 인자: export | import'); process.exit(2) }
const run = arg('run') ?? 'register-rejudge-01'
if (!/^[A-Za-z0-9-]{3,64}$/.test(run)) { console.error(`run 꼴이 아니다: ${run}`); process.exit(2) }
const dir = path.join(ROOT, 'scripts/source-genre/work', run)
const RUBRIC = 'register-rejudge-1 · 기준 docs/source-admin/GENRE_RULES.md register 절(경계 줄 포함) · 본문 전체를 읽고 판정'
const SIZE = 16

const db = await serviceDb()
const chunkFiles = () => (fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => /^chunk-\d+\.json$/.test(f)).sort() : [])

if (mode === 'export') {
  const runs = (arg('runs') ?? '').split(',').map((x) => x.trim()).filter(Boolean)
  if (!runs.length) { console.error('--runs a,b,… 가 필요하다'); process.exit(2) }
  const L = await import(pathToFileURL(path.join(ROOT, 'packages/library-pipeline/src/textbook/ledger-line.ts')).href)
  const rows = await selectIn(db, 'source_span_register', 'span_id, span_content_sha256, run_id', 'run_id', runs, 'span_id')
  const byRun = Object.fromEntries(runs.map((r) => [r, 0]))
  for (const r of rows) byRun[r.run_id]++
  const spans = new Map((await selectIn(db, 'source_ledger_span', 'id, ledger_id, passage, para_from, para_to, sentence_from, sentence_to, span_content_sha256', 'id', rows.map((r) => r.span_id))).map((s) => [s.id, s]))
  const ledgers = new Map((await selectIn(db, 'source_ledger', 'id, article_id', 'id', [...new Set([...spans.values()].map((s) => s.ledger_id))])).map((l) => [l.id, l]))
  const content = new Map((await selectIn(db, 'library_articles', 'id, content', 'id', [...new Set([...ledgers.values()].map((l) => l.article_id))])).map((a) => [a.id, a.content]))
  const exported = new Set()
  for (const f of chunkFiles()) for (const it of readJson(path.join(dir, f)).items) exported.add(it.item_id)
  const skip = {}
  const no = (k) => void (skip[k] = (skip[k] ?? 0) + 1)
  const items = []
  for (const r of [...rows].sort((a, b) => a.run_id.localeCompare(b.run_id) || a.span_id.localeCompare(b.span_id))) {
    const s = spans.get(r.span_id)
    if (!s) { no('span_gone'); continue }
    if (s.span_content_sha256 !== r.span_content_sha256) { no('hash_changed'); continue }
    if (exported.has(s.id)) { no('already_exported'); continue }
    const text = L.ledgerSpanText(content.get(ledgers.get(s.ledger_id)?.article_id) ?? '', s)
    if (!text) { no('span_text_missing'); continue }
    items.push({ item_id: s.id, span_content_sha256: s.span_content_sha256, passage: text })
  }
  let n = chunkFiles().length
  const before = n
  for (const part of chunkList(items, SIZE)) {
    n++
    writeJson(path.join(dir, `chunk-${String(n).padStart(2, '0')}.json`), { run, rubric: RUBRIC, values: REGISTERS, items: part })
  }
  console.log(JSON.stringify({ run, rows: rows.length, by_run: byRun, written: items.length, skipped: skip, new_chunks: n - before, chunks_total: n, dir }))
} else {
  if (!fs.existsSync(dir)) { console.error(`없음: ${dir}`); process.exit(2) }
  const commit = flag('commit')
  const skip = {}
  const no = (k) => void (skip[k] = (skip[k] ?? 0) + 1)
  const done = { changed: 0, same: 0 }
  const change = {}
  let missingOut = 0
  const at = new Date().toISOString()
  for (const f of chunkFiles()) {
    const outFile = path.join(dir, f.replace(/\.json$/, '.out.json'))
    if (!fs.existsSync(outFile)) { missingOut++; continue }
    const want = new Map(readJson(path.join(dir, f)).items.map((i) => [i.item_id, i.span_content_sha256]))
    const current = new Map((await selectIn(db, 'source_ledger_span', 'id, span_content_sha256', 'id', [...want.keys()])).map((s) => [s.id, s.span_content_sha256]))
    const now = new Map((await selectIn(db, 'source_span_register', 'span_id, span_content_sha256, register, reason_ko, run_id', 'span_id', [...want.keys()], 'span_id')).map((r) => [r.span_id, r]))
    const seen = new Set()
    for (const row of readJson(outFile).items ?? []) {
      const problem = registerRowProblem(row, want, current)
      if (problem) { no(problem); continue }
      if (seen.has(row.item_id)) { no('duplicate_in_out'); continue }
      seen.add(row.item_id)
      const d = rejudgePatch(now.get(row.item_id), row, want.get(row.item_id), run)
      if (d.skip) { no(d.skip); continue }
      done[d.kind]++
      if (d.kind === 'changed') { const k = `${now.get(row.item_id).register}→${row.register}`; change[k] = (change[k] ?? 0) + 1 }
      if (commit) {
        const { error } = await db.from('source_span_register').update({ ...d.patch, judged_at: at })
          .eq('span_id', row.item_id).eq('span_content_sha256', want.get(row.item_id))
        if (error) throw error
      }
    }
  }
  console.log(JSON.stringify({ run, commit, ...done, change, missing_out: missingOut, skipped: skip }))
}
