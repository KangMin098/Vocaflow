// scripts/source-genre/seed-card-import.mjs
//
// 씨앗 카드 ③ 들여오기 — work/<run>/chunk-NN.out.json { cards:[{ origin_id, source_url, topic, key_terms, thesis_skeleton, mode, register, field, closeness }] } → public.source_seed_card.
// 넣기 전 검사(_seed.cardProblem): 청크에 낸 원천만 · 원천 공개 범위 · 비공식 사본 주소 거부 · 칸 길이 · 원문 꼴(끊김 없이 8낱말 이상 · 마침표 2개 이상) 거부 · 닫힌 값.
// 원문은 받지 않는다. rights_bundle 은 원천 값을 따른다. 같은 원천 + 같은 topic 카드가 있으면 건너뜀(재실행 안전). 기본 dry-run, --commit 이면 넣는다.
//
// 실행(cwd = D:/workspace/Vocaflow-main-serving):
//   pnpm dlx tsx D:/workspace/Vocaflow-source-admin/scripts/source-genre/seed-card-import.mjs --run seed-card-01 [--commit]

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { flag, readJson, requireRunId, selectIn, serviceDb } from '../textbook/_bank.mjs'
import { cardProblem, cardRow } from './_seed.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const run = requireRunId()
const commit = flag('commit')
const dir = path.join(ROOT, 'scripts/source-genre/work', run)
if (!fs.existsSync(dir)) { console.error(`없음: ${dir}`); process.exit(2) }

const db = await serviceDb()
const skip = {}
const no = (k) => void (skip[k] = (skip[k] ?? 0) + 1)
let missingOut = 0, written = 0
for (const f of fs.readdirSync(dir).filter((x) => /^chunk-\d+\.json$/.test(x)).sort()) {
  const outFile = path.join(dir, f.replace(/\.json$/, '.out.json'))
  if (!fs.existsSync(outFile)) { missingOut++; continue }
  const allowed = new Set(readJson(path.join(dir, f)).items.map((i) => i.origin_id))
  const origins = new Map((await selectIn(db, 'source_seed_origin', 'id, source_url, public_scope, rights_bundle', 'id', [...allowed])).map((o) => [o.id, o]))
  const have = new Set((await selectIn(db, 'source_seed_card', 'origin_ref, topic', 'origin_ref', [...allowed], 'origin_ref')).map((c) => `${c.origin_ref}#${c.topic.toLowerCase()}`))
  const rows = []
  for (const card of readJson(outFile).cards ?? []) {
    if (!allowed.has(card?.origin_id)) { no('not_in_chunk'); continue }
    const problem = cardProblem(card, origins.get(card.origin_id))
    if (problem) { no(problem); continue }
    const row = cardRow(card, origins.get(card.origin_id), run)
    const key = `${row.origin_ref}#${row.topic.toLowerCase()}`
    if (have.has(key)) { no('already_loaded'); continue }
    have.add(key)
    rows.push(row)
  }
  if (commit && rows.length) {
    const { error } = await db.from('source_seed_card').insert(rows)
    if (error) throw error
  }
  written += rows.length
}
console.log(JSON.stringify({ run, commit, written, missing_out: missingOut, skipped: skip }))
