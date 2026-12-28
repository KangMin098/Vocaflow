// scripts/source-genre/register-export.mjs
//
// 원장 구간 register 다시 붙이기 ① 내보내기 — 모집단 = 띠 안(hak1 · hak2 · top · in/edge · 잣대 2.1 · 해시 일치) 지문 구간 · use/adapt ·
// 권리 법적 사용 가능(ledger-sample-export 와 같은 조건 · 약 21,685). 고정 순서(sha256(seed + span_id))로 --limit 만큼 20개씩:
//   scripts/source-genre/work/<run>/chunk-NN.json { run, rubric:'register-judge-1', values:[…], items:[{ item_id(=span_id), span_content_sha256, passage }] }
// 판정자는 register 하나 + reason_ko 를 chunk-NN.out.json { items:[{ item_id, register, reason_ko }] } 로 쓴다(규칙 docs/source-admin/GENRE_RULES.md register 절).
// 재실행 안전: 이미 source_span_register 에 같은 해시로 있는 구간 · 같은 run 폴더에 이미 낸 구간은 다시 내지 않는다. 번호는 이어 붙인다. 읽기만 한다.
//
// 실행(cwd = D:/workspace/projects/vocaflow/main):
//   pnpm dlx tsx D:/workspace/projects/vocaflow/worktrees/Vocaflow-source-admin/scripts/source-genre/register-export.mjs --run register-01 [--limit 400] [--seed register-1] [--exclude-runs register-05] [--dry-run]

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

import { arg, flag, readJson, requireRunId, selectIn, serviceDb, writeJson } from '../textbook/_bank.mjs'
import { chunkList } from './_genre.mjs'
import { POP_BANDS, populationProblem, rankOf, REGISTER_RUBRIC, REGISTERS } from './_register.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const L = await import(pathToFileURL(path.join(ROOT, 'packages/library-pipeline/src/textbook/ledger-line.ts')).href)
const run = requireRunId()
const limit = arg('limit') == null ? Infinity : Number(arg('limit'))
if (!(limit === Infinity || (Number.isInteger(limit) && limit > 0))) throw new Error('--limit 은 양의 정수')
const seed = arg('seed') ?? 'register-1'
const dir = path.join(ROOT, 'scripts/source-genre/work', run)

const db = await serviceDb()
const bands = []
for (let last = null; ;) {
  let q = db.from('source_ledger_span_band').select('span_id, exam_band, span_content_sha256')
    .eq('ruler_version', 'exam-band-2.1').in('exam_band', POP_BANDS).in('band_fit', ['in', 'edge']).order('span_id').limit(1000)
  if (last) q = q.gt('span_id', last)
  const { data, error } = await q
  if (error) throw error
  bands.push(...data)
  if (data.length < 1000) break
  last = data.at(-1).span_id
}
const spans = new Map((await selectIn(db, 'source_ledger_span', 'id, ledger_id, passage, para_from, para_to, sentence_from, sentence_to, span_content_sha256', 'id', [...new Set(bands.map((b) => b.span_id))])).map((s) => [s.id, s]))
const ledgers = new Map((await selectIn(db, 'source_ledger', 'id, article_id, decision', 'id', [...new Set([...spans.values()].map((s) => s.ledger_id))])).map((l) => [l.id, l]))
const arts = new Map((await selectIn(db, 'library_articles', 'id, display_only, copyright_safe_in_kr, license_class', 'id', [...new Set([...ledgers.values()].map((l) => l.article_id))])).map((a) => [a.id, a]))
const done = new Map((await selectIn(db, 'source_span_register', 'span_id, span_content_sha256', 'span_id', [...spans.keys()], 'span_id')).map((r) => [r.span_id, r.span_content_sha256]))

const exported = new Set()
const files = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => /^chunk-\d+\.json$/.test(f)).sort() : []
for (const f of files) for (const it of readJson(path.join(dir, f)).items) exported.add(it.item_id)
// --exclude-runs a,b — 다른 run 폴더에 이미 낸(아직 적재 전) 구간도 뺀다(같은 구간을 두 번 판정에 보내지 않음).
const pending = new Set()
for (const other of (arg('exclude-runs') ?? '').split(',').map((x) => x.trim()).filter(Boolean)) {
  const od = path.join(ROOT, 'scripts/source-genre/work', other)
  if (!fs.existsSync(od)) throw new Error(`--exclude-runs 폴더 없음: ${od}`)
  for (const f of fs.readdirSync(od).filter((x) => /^chunk-\d+\.json$/.test(x))) for (const it of readJson(path.join(od, f)).items) pending.add(it.item_id)
}

const drop = {}
const no = (k) => void (drop[k] = (drop[k] ?? 0) + 1)
const seen = new Set()
const pop = []
for (const b of bands) {
  if (seen.has(b.span_id)) continue
  seen.add(b.span_id)
  const span = spans.get(b.span_id)
  const ledger = span && ledgers.get(span.ledger_id)
  const problem = populationProblem({ band: b, span, ledger, article: ledger && arts.get(ledger.article_id) })
  if (problem) { no(problem); continue }
  pop.push(span)
}
const todo = pop.filter((s) => {
  if (done.get(s.id) === s.span_content_sha256) { no('already_judged'); return false }
  if (exported.has(s.id)) { no('already_exported'); return false }
  if (pending.has(s.id)) { no('pending_other_run'); return false }
  return true
}).sort((a, b) => rankOf(seed, a.id).localeCompare(rankOf(seed, b.id)))
const pick = todo.slice(0, limit)
const summary = { run, seed, population: pop.length, remaining: todo.length, picked: pick.length, dropped: drop }
if (flag('dry-run')) { console.log(JSON.stringify({ dry_run: true, ...summary })); process.exit(0) }

const content = new Map((await selectIn(db, 'library_articles', 'id, content', 'id', [...new Set(pick.map((s) => ledgers.get(s.ledger_id).article_id))])).map((a) => [a.id, a.content]))
const items = []
for (const s of pick) {
  const text = L.ledgerSpanText(content.get(ledgers.get(s.ledger_id).article_id) ?? '', s)
  if (!text) { no('span_text_missing'); continue }
  items.push({ item_id: s.id, span_content_sha256: s.span_content_sha256, passage: text })
}
fs.mkdirSync(dir, { recursive: true })
let n = files.length
for (const part of chunkList(items)) {
  n++
  writeJson(path.join(dir, `chunk-${String(n).padStart(2, '0')}.json`), { run, rubric: REGISTER_RUBRIC, values: REGISTERS, items: part })
}
console.log(JSON.stringify({ ...summary, written: items.length, new_chunks: n - files.length, chunks_total: n, dir }))
