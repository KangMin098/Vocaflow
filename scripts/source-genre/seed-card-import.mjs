// scripts/source-genre/seed-card-import.mjs
//
// 씨앗 카드 ③ 들여오기 — work/<run>/chunk-NN.out.json { cards:[{ origin_id, source_url, topic, key_terms, thesis_skeleton, mode, register, field, closeness }] } → public.source_seed_card.
// 넣기 전 검사(_seed.cardProblem): 청크에 낸 원천만 · 원천 공개 범위 · 비공식 사본 주소 거부 · 칸 길이 · 원문 꼴(끊김 없이 8낱말 이상 · 마침표 2개 이상) 거부 · 닫힌 값.
// 원문은 받지 않는다. rights_bundle 은 원천 값을 따른다. 같은 원천 + 같은 topic 카드가 있으면 건너뜀(재실행 안전). 기본 dry-run, --commit 이면 넣는다.
//
// 실행(cwd = D:/workspace/projects/vocaflow/main):
//   pnpm dlx tsx D:/workspace/projects/vocaflow/worktrees/Vocaflow-source-admin/scripts/source-genre/seed-card-import.mjs --run seed-card-01 [--commit]
//
// 원천 없이 만든 카드(책 카드 · origin_id 없음): from_origin_id + source_url 로 source_seed_origin 을 찾고, 없으면 --batch(기본 work/seed-origin/next-batch.json)의
// 그 행으로 원천을 먼저 넣는다(_seed.planBookOrigins — originRow · 호스트 갈래 다시 거름 · 막힘 · 확인 필요면 원천 · 카드 모두 건너뜀 · 카드 0장 원천은 넣지 않음).
//   pnpm dlx tsx .../seed-card-import.mjs --run seed-card-books-01 [--batch work/seed-origin/next-batch.json] [--commit]

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { arg, flag, readJson, requireRunId, selectIn, serviceDb } from '../textbook/_bank.mjs'
import { bookKey, cardProblem, cardRow, planBookOrigins } from './_seed.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const run = requireRunId()
const commit = flag('commit')
const dir = path.join(ROOT, 'scripts/source-genre/work', run)
if (!fs.existsSync(dir)) { console.error(`없음: ${dir}`); process.exit(2) }

const db = await serviceDb()
const skip = {}
const no = (k) => void (skip[k] = (skip[k] ?? 0) + 1)
const chunks = []
let missingOut = 0
for (const f of fs.readdirSync(dir).filter((x) => /^chunk-\d+\.json$/.test(x)).sort()) {
  const outFile = path.join(dir, f.replace(/\.json$/, '.out.json'))
  if (!fs.existsSync(outFile)) { missingOut++; continue }
  chunks.push({ items: readJson(path.join(dir, f)).items, cards: readJson(outFile).cards ?? [] })
}

// 원천 없는 카드 — 원천 잇기(먼저 넣을 원천)
const unlinked = chunks.flatMap((c) => c.cards.filter((k) => !k?.origin_id && k?.from_origin_id))
let originsInserted = 0, originPlan = null
const bookOrigin = new Map() // key → 원천 행(id 포함 · dry-run 은 id 없음)
if (unlinked.length) {
  const batchFile = path.resolve(ROOT, 'scripts/source-genre', arg('batch') ?? 'work/seed-origin/next-batch.json')
  const bj = readJson(batchFile)
  const batch = Array.isArray(bj) ? bj : bj.items
  const existing = await selectIn(db, 'source_seed_origin', 'id, from_origin_id, source_url, source_kind, public_scope, rights_bundle', 'from_origin_id', [...new Set(unlinked.map((k) => k.from_origin_id))], 'id')
  originPlan = planBookOrigins(unlinked, batch, existing, run)
  for (const o of existing) bookOrigin.set(bookKey(o.from_origin_id, o.source_url), o)
  if (commit && originPlan.insert.length) {
    const { data, error } = await db.from('source_seed_origin').insert(originPlan.insert.map((x) => x.row)).select('id, from_origin_id, source_url, source_kind, public_scope, rights_bundle')
    if (error) throw error
    originsInserted = data.length
    for (const o of data) bookOrigin.set(bookKey(o.from_origin_id, o.source_url), o)
  } else for (const x of originPlan.insert) bookOrigin.set(x.key, { id: null, ...x.row })
}

let written = 0
for (const { items, cards } of chunks) {
  const allowed = new Set(items.map((i) => i.origin_id).filter(Boolean))
  const allowedBook = new Set(items.filter((i) => !i.origin_id && i.from_origin_id).map((i) => bookKey(i.from_origin_id, i.source_url)))
  const origins = new Map((await selectIn(db, 'source_seed_origin', 'id, source_url, source_kind, public_scope, rights_bundle', 'id', [...allowed])).map((o) => [o.id, o]))
  const ids = [...allowed, ...[...allowedBook].map((k) => bookOrigin.get(k)?.id).filter(Boolean)]
  const have = new Set((await selectIn(db, 'source_seed_card', 'origin_ref, topic', 'origin_ref', ids, 'origin_ref')).map((c) => `${c.origin_ref}#${c.topic.toLowerCase()}`))
  const rows = []
  for (const card of cards) {
    let origin
    if (card?.origin_id) {
      if (!allowed.has(card.origin_id)) { no('not_in_chunk'); continue }
      origin = origins.get(card.origin_id)
    } else if (card?.from_origin_id) {
      const key = bookKey(card.from_origin_id, card.source_url)
      if (!allowedBook.has(key)) { no('not_in_chunk'); continue }
      if (originPlan?.skip[key]) { no(originPlan.skip[key]); continue }
      origin = bookOrigin.get(key)
    } else { no('no_origin'); continue }
    const problem = cardProblem(card, origin)
    if (problem) { no(problem); continue }
    const row = cardRow(card, origin, run)
    const key = `${row.origin_ref ?? card.from_origin_id}#${row.topic.toLowerCase()}`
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
const originSkip = {}
for (const r of Object.values(originPlan?.skip ?? {})) originSkip[r] = (originSkip[r] ?? 0) + 1
console.log(JSON.stringify({
  run, commit, written, missing_out: missingOut, skipped: skip,
  book_origins: originPlan && { to_insert: originPlan.insert.length, inserted: commit ? originsInserted : null, linked_existing: [...originPlan.link.values()].filter(Boolean).length, skipped: originSkip },
}))
