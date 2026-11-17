// scripts/textbook/bank-compose.mjs
//
// **품목 엮기(K2).** 자리 명세(JSON) → 그 실행의 admitted · 판 일치 문항에서
// 단원(유형 하나) × 꼭지 × 문항을 결정론으로 엮어 bank_product → bank_unit → bank_lesson → bank_lesson_item 에 쓴다.
// 규칙: 한 품목 안에 같은 글 두 번 없음 · 명세의 exclude_runs 에 적힌 다른 품목이 쓴 글도 뺀다(자리 사이 겹침 금지) ·
//       모자라면 채우지 않고 멈춘다(shortfall) · 지문 수준 = 실린 글의 낱말 수준 평균(vrl_components.weighted_avg)의 가운데 값.
// 자리 거름(S27 — 한 실행에 유형이 같은 자리가 둘이면 서로의 문항이 섞인다): 명세의 `batches`(bank_item.maker_batch 목록) · `articles_file`(글 id 목록 JSON)
//   이 있으면 그 문항 · 그 글만 후보다. `apart_articles`(글 id 묶음의 배열)는 한 품목에 함께 싣지 않을 글 — 묶음마다 하나만 실린다(닮은 소재).
// 품목은 draft 로 쓴다. --open 이면 shortfall 이 없을 때만 open 으로.
// 재실행 안전: 같은 명세 · 같은 재고 → 같은 차례. 같은 (run, slot) 의 품목이 이미 있으면 거절한다(고치려면 revision 을 올린 새 명세).
//
// 명세 예(_f/work-a/slot-ga.json):
//   { "run": "pilot-1", "slot": "ga", "title": "…", "basis": "kice3", "map_task": "R3",
//     "unit_types": ["topic","main_point"], "lessons_per_unit": 4, "items_per_lesson": 2,
//     "revision": 1, "exclude_slots": ["na"] }
// 실행: pnpm dlx tsx scripts/textbook/bank-compose.mjs --spec <파일> [--commit] [--open]

import { arg, flag, gate, readJson, selectIn, serviceDb } from './_bank.mjs'

const specPath = arg('spec')
if (!specPath) {
  console.error('--spec <자리 명세 JSON> 이 필요하다')
  process.exit(2)
}
const spec = readJson(specPath)
for (const k of ['run', 'slot', 'title', 'basis', 'map_task', 'unit_types', 'lessons_per_unit', 'items_per_lesson'])
  if (spec[k] == null) throw new Error(`명세에 ${k} 가 없다`)
const COMMIT = flag('commit')
const OPEN = flag('open')
const db = await serviceDb()

const { data: existing } = await db.from('bank_product').select('id, spec, revision').eq('run_id', spec.run)
const mine = (existing ?? []).filter((p) => p.spec?.slot === spec.slot && p.revision === (spec.revision ?? 1))
if (mine.length) {
  console.error(`이미 있다: run ${spec.run} · slot ${spec.slot} · revision ${spec.revision ?? 1} → ${mine[0].id}`)
  process.exit(1)
}
// 다른 자리가 이미 쓴 글
const exclude = new Set()
for (const p of (existing ?? []).filter((p) => (spec.exclude_slots ?? []).includes(p.spec?.slot)))
  for (const a of p.spec?.article_ids ?? []) exclude.add(a)

const { data: bankAll, error } = await db.from('bank_item').select('item_id, source_article_id, maker_batch, review_summary').eq('run_id', spec.run).eq('state', 'admitted')
if (error) throw new Error('bank_item: ' + error.message)
const onlyBatches = Array.isArray(spec.batches) && spec.batches.length ? new Set(spec.batches.map(String)) : null
const onlyArticles = spec.articles_file ? new Set(readJson(spec.articles_file).map(String)) : null
const bank = bankAll.filter((b) => (!onlyBatches || onlyBatches.has(String(b.maker_batch))) && (!onlyArticles || onlyArticles.has(String(b.source_article_id))))
if (onlyBatches || onlyArticles) console.log(`자리 거름 — 은행 문항 ${bankAll.length} 가운데 ${bank.length}`)
const items = new Map((await selectIn(db, 'csat_dcp_items', 'id, type, payload, answer_key', 'id', bank.map((b) => b.item_id))).map((r) => [r.id, r]))
const arts = new Map((await selectIn(db, 'library_articles', 'id, vrl_components', 'id', [...new Set(bank.map((b) => b.source_article_id))])).map((a) => [a.id, a]))

const candidates = []
for (const b of bank) {
  const { data: current, error: e } = await db.rpc('bank_item_is_current', { p_item_id: b.item_id })
  if (e) throw new Error('bank_item_is_current: ' + e.message)
  if (!current) continue
  const it = items.get(b.item_id)
  if (!it || !spec.unit_types.includes(it.type)) continue
  const { data: digest, error: ed } = await db.rpc('bank_item_digest', { p_payload: it.payload, p_answer_key: it.answer_key })
  if (ed) throw new Error('bank_item_digest: ' + ed.message)
  candidates.push({ item_id: b.item_id, type: it.type, article_id: b.source_article_id, digest, // 낱말 수준: 원장 길의 문항은 구간의 낱말 평균(원장 mean_v — 범위를 정할 때 쓴 것과 같은 계산), 그 밖은 글의 weighted_avg.
    vl_avg: Number(b.review_summary?.source?.basis === 'ledger' ? b.review_summary.source.mean_v : arts.get(b.source_article_id)?.vrl_components?.weighted_avg) })
}

const out = gate.composeBankProduct(
  { unitTypes: spec.unit_types, lessonsPerUnit: spec.lessons_per_unit, itemsPerLesson: spec.items_per_lesson, seed: `${spec.run}:${spec.slot}:${spec.revision ?? 1}`, excludeArticles: exclude, apartArticles: spec.apart_articles ?? [] },
  candidates,
)
const level = gate.passageBand(spec.basis, out.units.flatMap((u) => u.lessons.flatMap((l) => l.items.map((i) => i.vl_avg))))
console.log(`자리 ${spec.slot} — 후보 ${candidates.length} · 실을 문항 ${out.articleIds.length} · 지문 수준 ${level.band}(${level.median})`)
for (const s of out.shortfall) console.log(`  모자람: 단원 ${s.unit}(${s.item_type}) ${s.have}/${s.need}`)
if (!COMMIT) {
  console.log('\n--commit 을 붙이면 draft 품목을 쓴다.')
  process.exit(0)
}

const minutes = gate.BANK_MINUTES_PER_ITEM * spec.items_per_lesson
const { data: prod, error: ep } = await db
  .from('bank_product')
  .insert({
    title: spec.title,
    basis: spec.basis,
    map_task: spec.map_task,
    item_types: spec.unit_types,
    units: spec.unit_types.length,
    lessons_per_unit: spec.lessons_per_unit,
    items_per_lesson: spec.items_per_lesson,
    lesson_minutes: minutes,
    passage_band: level.band,
    passage_vl_avg: level.median,
    revision: spec.revision ?? 1,
    state: 'draft',
    spec: { ...spec, article_ids: out.articleIds, shortfall: out.shortfall },
    run_id: spec.run,
  })
  .select('id')
  .single()
if (ep) throw new Error('bank_product: ' + ep.message)
// 층마다 한 번에 넣는다(단원 → 꼭지 → 차례) — 루프 안 단건 쓰기를 만들지 않는다(row-write-budget).
const { data: unitRows, error: eu } = await db
  .from('bank_unit')
  .insert(out.units.map((u) => ({ product_id: prod.id, no: u.no, item_type: u.item_type })))
  .select('id, no')
if (eu) throw new Error('bank_unit: ' + eu.message)
const unitId = new Map(unitRows.map((r) => [r.no, r.id]))
const { data: lessonRows, error: el } = await db
  .from('bank_lesson')
  .insert(out.units.flatMap((u) => u.lessons.map((l) => ({ unit_id: unitId.get(u.no), no: l.no, est_minutes: minutes }))))
  .select('id, unit_id, no')
if (el) throw new Error('bank_lesson: ' + el.message)
const lessonId = new Map(lessonRows.map((r) => [`${r.unit_id}:${r.no}`, r.id]))
const itemRows = out.units.flatMap((u) =>
  u.lessons.flatMap((l) => l.items.map((it, i) => ({ lesson_id: lessonId.get(`${unitId.get(u.no)}:${l.no}`), pos: i + 1, item_id: it.item_id, item_digest: it.digest }))),
)
if (itemRows.length) {
  const { error: ei } = await db.from('bank_lesson_item').insert(itemRows)
  if (ei) throw new Error('bank_lesson_item: ' + ei.message)
}
if (OPEN && !out.shortfall.length) {
  const { error: eo } = await db.from('bank_product').update({ state: 'open', opened_at: new Date().toISOString() }).eq('id', prod.id)
  if (eo) throw new Error('open: ' + eo.message)
}
console.log(`품목 ${prod.id} — ${OPEN && !out.shortfall.length ? 'open' : 'draft'}`)
