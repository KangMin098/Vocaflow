// scripts/textbook/bank-compose.mjs
//
// **품목 엮기(K2).** 자리 명세(JSON) → 그 실행의 admitted · 판 일치 문항에서
// 단원(유형 하나) × 꼭지 × 문항을 결정론으로 엮어 bank_product → bank_unit → bank_lesson → bank_lesson_item 에 쓴다.
// 규칙: 한 품목 안에 같은 글 두 번 없음 · 명세의 exclude_runs 에 적힌 다른 품목이 쓴 글도 뺀다(자리 사이 겹침 금지) ·
//       모자라면 채우지 않고 멈춘다(shortfall) · 지문 수준 = 실린 글의 낱말 수준 평균(vrl_components.weighted_avg)의 가운데 값.
// 자리 거름(S27 — 한 실행에 유형이 같은 자리가 둘이면 서로의 문항이 섞인다): 명세의 `batches`(bank_item.maker_batch 목록) · `articles_file`(글 id 목록 JSON)
//   이 있으면 그 문항 · 그 글만 후보다. `apart_articles`(글 id 묶음의 배열)는 한 품목에 함께 싣지 않을 글 — 묶음마다 하나만 실린다(닮은 소재).
// 품목은 draft 로 쓴다. --open 이면 shortfall 이 없을 때만 open 으로.
// S48 띠(생산 기준 = 실제 시험 띠): 명세의 `band_rule: true` 면 문항 지문의 띠가 기준의 띠(고1 hak1 · 고2 hak2 · 고3·수능 top)와 같고
//   band_fit 이 out 이 아닌 문항만 후보다 — 띠는 원장 길 문항이면 그 구간의 띠(source_ledger_span_band · 해시 같을 때만),
//   `item_bands_file`(문항 id → { exam_band, band_fit } JSON · 파일럿처럼 구간이 없는 문항의 지문을 직접 판 것)이 있으면 그 값. 띠가 없으면 뺀다.
//   `pool_runs`(실행 id 목록)를 주면 그 실행들의 문항을 함께 후보로 삼는다(판 교체 — 옛 판의 문항 + 다른 실행의 띠 맞는 문항). 품목의 run_id 는 `run`.
//   지문 수준(passage_band)은 띠 길이면 'in'(모든 문항이 기준 띠) · 낱말 평균 가운데 값은 그대로 적는다.
//   `keep_items`(문항 id 목록)는 먼저 싣는다 — 판 교체에서 옛 판의 띠 맞는 문항을 남기고 어긋난 자리만 바꾼다.
// 재실행 안전: 같은 명세 · 같은 재고 → 같은 차례. 같은 (run, slot) 의 품목이 이미 있으면 거절한다(고치려면 revision 을 올린 새 명세).
//
// 명세 예(_f/work-a/slot-ga.json):
//   { "run": "pilot-1", "slot": "ga", "title": "…", "basis": "kice3", "map_task": "R3",
//     "unit_types": ["topic","main_point"], "lessons_per_unit": 4, "items_per_lesson": 2,
//     "revision": 1, "exclude_slots": ["na"], "exclude_articles": ["<글 id>"] }
// 실행: pnpm dlx tsx scripts/textbook/bank-compose.mjs --spec <파일> [--commit] [--open]

import { arg, flag, gate, readJson, selectIn, serviceDb } from './_bank.mjs'
import { articleRoots, productFamilyRoots } from './_family.mjs'

const { LEDGER_GENRE_EXCLUDED_TYPES: LEDGER_GENRE_EXCLUDED } = await import(new URL('../../packages/library-pipeline/src/textbook/ledger-line.ts', import.meta.url).href)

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
// `exclude_articles`(글 id 목록): 원문 결함 등으로 이 판에 싣지 않을 글 — 문항 상태는 바꾸지 않는다(DB 쓰기 없음)
for (const a of spec.exclude_articles ?? []) exclude.add(String(a))

const POOL_RUNS = Array.isArray(spec.pool_runs) && spec.pool_runs.length ? spec.pool_runs.map(String) : [spec.run]
const { data: bankAll, error } = await db.from('bank_item').select('item_id, source_article_id, maker_batch, review_summary').in('run_id', POOL_RUNS).eq('state', 'admitted')
if (error) throw new Error('bank_item: ' + error.message)
// LONG_A 8 「기초」 자리: 명세의 band_target: 'below' 면 기준 띠 대신 below(기준보다 쉬운 글) 문항만 · 지문 수준 below
if (spec.band_target != null && spec.band_target !== 'below') throw new Error('band_target 는 below 만')
const BASIS_BAND = spec.band_target ?? { g1: 'hak1', g2: 'hak2', kice3: 'top' }[spec.basis]
const itemBand = new Map()
const itemGenre = new Map()
if (spec.band_rule) {
  if (!BASIS_BAND) throw new Error(`띠 길: 기준 ${spec.basis} 의 띠가 없다`)
  const sids = [...new Set(bankAll.map((b) => b.review_summary?.source?.span_id).filter(Boolean))]
  const spanRows = new Map((await selectIn(db, 'source_ledger_span', 'id, span_content_sha256, genre', 'id', sids)).map((r) => [r.id, r]))
  for (const b of bankAll) { const g = spanRows.get(b.review_summary?.source?.span_id)?.genre; if (g) itemGenre.set(b.item_id, g) }
  const bandRows = (await selectIn(db, 'source_ledger_span_band', 'span_id, ruler_version, span_content_sha256, exam_band, band_fit', 'span_id', sids)).filter((r) => r.ruler_version === (spec.band_ruler ?? 'exam-band-2.1') && spanRows.get(r.span_id)?.span_content_sha256 === r.span_content_sha256)
  const bySpan = new Map(bandRows.map((r) => [r.span_id, r]))
  const fromFile = spec.item_bands_file ? readJson(spec.item_bands_file) : {}
  for (const b of bankAll) {
    const r = bySpan.get(b.review_summary?.source?.span_id) ?? fromFile[b.item_id] ?? null
    if (r) itemBand.set(b.item_id, r)
  }
}
const bandOk = (id) => {
  const r = itemBand.get(id)
  return !!r && r.exam_band === BASIS_BAND && (spec.band_target === 'below' || r.band_fit !== 'out')
}
const onlyBatches = Array.isArray(spec.batches) && spec.batches.length ? new Set(spec.batches.map(String)) : null
const onlyArticles = spec.articles_file ? new Set(readJson(spec.articles_file).map(String)) : null
const bankSlot = bankAll.filter((b) => (!onlyBatches || onlyBatches.has(String(b.maker_batch))) && (!onlyArticles || onlyArticles.has(String(b.source_article_id))))
if (onlyBatches || onlyArticles) console.log(`자리 거름 — 은행 문항 ${bankAll.length} 가운데 ${bankSlot.length}`)
const bank = spec.band_rule ? bankSlot.filter((b) => bandOk(b.item_id)) : bankSlot
if (spec.band_rule) console.log(`띠 거름(${BASIS_BAND}) — ${bankSlot.length} 가운데 ${bank.length} · 띠 없음 ${bankSlot.filter((b) => !itemBand.has(b.item_id)).length} · 다른 띠 ${bankSlot.filter((b) => itemBand.has(b.item_id) && !bandOk(b.item_id)).length}`)
const items = new Map((await selectIn(db, 'csat_dcp_items', 'id, type, payload, answer_key', 'id', bank.map((b) => b.item_id))).map((r) => [r.id, r]))
const arts = new Map((await selectIn(db, 'library_articles', 'id, vrl_components', 'id', [...new Set(bank.map((b) => b.source_article_id))])).map((a) => [a.id, a]))

const candidates = []
for (const b of bank) {
  const { data: current, error: e } = await db.rpc('bank_item_is_current', { p_item_id: b.item_id })
  if (e) throw new Error('bank_item_is_current: ' + e.message)
  if (!current) continue
  const it = items.get(b.item_id)
  if (!it || !spec.unit_types.includes(it.type)) continue
  // 띠 길(S48): 편지 · 안내문 구간의 주제 · 요지 · 제목 · 요약 문항은 싣지 않는다(S42 갈래 거름 — 거름 전에 만든 옛 문항도)
  if (spec.band_rule && LEDGER_GENRE_EXCLUDED[itemGenre.get(b.item_id)]?.includes(it.type)) continue
  const { data: digest, error: ed } = await db.rpc('bank_item_digest', { p_payload: it.payload, p_answer_key: it.answer_key })
  if (ed) throw new Error('bank_item_digest: ' + ed.message)
  candidates.push({ item_id: b.item_id, type: it.type, article_id: b.source_article_id, digest, // 낱말 수준: 원장 길의 문항은 구간의 낱말 평균(원장 mean_v — 범위를 정할 때 쓴 것과 같은 계산), 그 밖은 글의 weighted_avg.
    vl_avg: Number(b.review_summary?.source?.basis === 'ledger' ? b.review_summary.source.mean_v : arts.get(b.source_article_id)?.vrl_components?.weighted_avg) })
}

// S50(F 의 A-F1): 글 가족(adapted_from_id 의 뿌리)으로 겹침을 막는다 —
//   ① 다른 열린 · 초안 품목(이 판이 바꾸는 옛 판 spec.replaces 는 빼고)에 같은 가족의 글이 있으면 후보에서 뺀다
//   ② 한 품목 안에서 같은 가족의 글 둘(원래 글 · 고친 글)은 apart 묶음으로 하나만 싣는다
const roots = await articleRoots(db, candidates.map((c) => c.article_id))
const blocked = await productFamilyRoots(db, { except: spec.replaces ? [spec.replaces] : [] })
const famOf = (id) => roots.get(String(id)) ?? String(id)
const fresh = candidates.filter((c) => !blocked.has(famOf(c.article_id)))
if (fresh.length < candidates.length) console.log(`가족 거름 — 다른 권에 같은 가족의 글이 있는 후보 ${candidates.length - fresh.length} 뺌`)
const families = new Map()
for (const c of fresh) families.set(famOf(c.article_id), (families.get(famOf(c.article_id)) ?? new Set()).add(String(c.article_id)))
const familyApart = [...families.values()].filter((s) => s.size > 1).map((s) => [...s])
const out = gate.composeBankProduct(
  { unitTypes: spec.unit_types, lessonsPerUnit: spec.lessons_per_unit, itemsPerLesson: spec.items_per_lesson, seed: `${spec.run}:${spec.slot}:${spec.revision ?? 1}`, excludeArticles: exclude, apartArticles: [...(spec.apart_articles ?? []), ...familyApart], preferItems: new Set(spec.keep_items ?? []) },
  fresh,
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
    // 학습자가 보는 이름에는 만든 사람용 꼬리 「(설계 글)」 「(원장 …)」 를 붙이지 않는다 — 원래 이름은 spec.title(아래 spec 열)에 남는다
    title: spec.title.replace(/\s*\((?:원장[^)]*|설계 글)\)/g, '').trim(),
    basis: spec.basis,
    map_task: spec.map_task,
    item_types: spec.unit_types,
    units: spec.unit_types.length,
    lessons_per_unit: spec.lessons_per_unit,
    items_per_lesson: spec.items_per_lesson,
    lesson_minutes: minutes,
    passage_band: spec.band_rule ? (spec.band_target === 'below' ? 'below' : 'in') : level.band,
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
