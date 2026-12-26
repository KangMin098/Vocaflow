// scripts/source-genre/attach-genre.mjs
//
// W6 — 집필 글이 적재될 때 갈래를 함께 붙이는 길. W 의 finish-order.sh(결과 → 적재 → 원장 1.1 → 띠 2.1) 뒤에 한 줄로 붙인다.
// 갈래 = GENRE_RULES 의 mode · field · register. 원장 구간은 mode · field 를 깊은 읽기 1.1 의 genre · domain 으로 이미 갖고 있고(_ledger-map 대응),
//   빠진 것은 register 하나다 — register-05/06 이 쓴 곳(source_span_register · 구간 해시에 묶임 · 같은 닫힌 값)에 같은 꼴로 넣는다.
// 정하는 차례(구간마다 처음 맞는 것):
//   ① 유형 규칙 — 목적(purpose) → notice · 심경(mood) · 장문(long_reference) → story (composed_spec target_type · slot.item_type · id 목록 bank_type)
//   ② 1.1 genre 대응 — narrative → story · letter_notice → notice · news_report → news · research_report → academic (_ledger-map GENRE_TO_REGISTER)
//   ③ P4R 씨앗 카드의 register(카드 판정자가 붙인 값)
//   ④ 그 밖(설명 · 논증 — academic / essay 갈림)은 판정 드레인 청크로 낸다: register-export 와 같은 꼴 → 판정자 → register-import --run <run> --commit
// 빈 칸만: 이미 source_span_register 에 지금 해시로 있는 구간은 건너뛴다. 재실행 안전(덮지 않음 · 같은 run 폴더의 청크에 이미 낸 구간은 다시 내지 않음).
// 기본은 미리보기 — --commit 이면 ①~③ 을 넣고 ④ 청크 파일을 쓴다.
// W6 구조 요건: 글의 유형에 자리 규격 structure_req(닫힌 코드 14 · _order-fit STRUCTURE_CODES)가 있으면 그 코드들을 판정할 struct-chunk-NN.json 도 같은 run 폴더에 쓴다
//   (지금 해시로 source_span_structure 에 있으면 건너뜀 · 표가 아직 없으면 전부 낸다) → 판정자 struct-chunk-NN.out.json { items:[{ item_id, item_type, met, missing, unsure, reason_ko }] }
//   → structure-import.mjs --run <run> --commit. order-run --import 가 이 판정으로 안 맞음 까닭 structure_missing 을 주문 결과에 남긴다.
//
// 실행(cwd = D:/workspace/projects/vocaflow/main):
//   pnpm dlx tsx D:/workspace/projects/vocaflow/worktrees/Vocaflow-source-admin/scripts/source-genre/attach-genre.mjs --ids-file <_f/W_<무리>-ids.json> [--run genre-<무리>] [--commit]

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

import { arg, flag, readJson, selectIn, serviceDb, writeJson } from '../textbook/_bank.mjs'
import { chunkList } from './_genre.mjs'
import { decideSpan, structureCodesFor, structureReqByType, typeOf } from './_attach-genre.mjs'
import { STRUCTURE_RUBRIC } from '../source-order/_order-fit.mjs'
import { mapLedgerSpan } from './_ledger-map.mjs'
import { REGISTER_RUBRIC, REGISTERS } from './_register.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const L = await import(pathToFileURL(path.join(ROOT, 'packages/library-pipeline/src/textbook/ledger-line.ts')).href)
const idsFile = arg('ids-file')
if (!idsFile || !fs.existsSync(idsFile)) { console.error('--ids-file <W_<무리>-ids.json> 이 필요하다'); process.exit(2) }
const COMMIT = flag('commit')
const raw = readJson(idsFile)
const rows = Array.isArray(raw) ? raw.map((r) => (typeof r === 'string' ? { id: r } : r)) : (raw.rows ?? raw.items ?? []).map((r) => ({ ...r, id: r.id ?? r.article_id }))
const run = (arg('run') ?? `genre-${path.basename(idsFile).replace(/^W_/, '').replace(/-ids\.json$/, '')}`).replace(/[^A-Za-z0-9-]/g, '-').slice(0, 64)
if (!/^[A-Za-z0-9-]{3,64}$/.test(run)) { console.error(`run 이름이 꼴에 안 맞는다: ${run}`); process.exit(2) }
const dir = path.join(ROOT, 'scripts/source-genre/work', run)

const db = await serviceDb()
const ids = [...new Set(rows.map((r) => r.id).filter(Boolean))]
const bankType = new Map(rows.map((r) => [r.id, r.bank_type ?? null]))
const arts = new Map((await selectIn(db, 'library_articles', 'id, source, composed_spec, content', 'id', ids)).map((a) => [a.id, a]))
const ledgers = await selectIn(db, 'source_ledger', 'id, article_id, decision', 'article_id', ids)
const spans = await selectIn(db, 'source_ledger_span', 'id, ledger_id, passage, genre, domain, para_from, para_to, sentence_from, sentence_to, span_content_sha256', 'ledger_id', ledgers.map((l) => l.id))
const ledgerOf = new Map(ledgers.map((l) => [l.id, l]))
const have = new Map((await selectIn(db, 'source_span_register', 'span_id, span_content_sha256', 'span_id', spans.map((s) => s.id), 'span_id')).map((r) => [r.span_id, r.span_content_sha256]))
const cardIds = [...new Set([...arts.values()].map((a) => a.composed_spec?.seed_card_id).filter(Boolean))]
const cardReg = new Map((cardIds.length ? await selectIn(db, 'source_seed_card', 'id, register', 'id', cardIds) : []).map((c) => [c.id, c.register]))

// 구조 요건 — 자리 규격(유형별 합) · 이미 판정(지금 해시) · 표가 아직 없으면(적용 전) 판정 없음으로 보고 전부 낸다.
const missingTable = (e) => /PGRST205|42P01|could not find the table|does not exist/i.test(String(e?.message ?? e))
const specRes = await db.from('source_slot_spec').select('item_type, structure_req')
if (specRes.error) throw new Error(`source_slot_spec: ${specRes.error.message}`)
const reqByType = structureReqByType(specRes.data)
let haveStruct = new Map()
try {
  haveStruct = new Map((await selectIn(db, 'source_span_structure', 'id, span_id, item_type, span_content_sha256', 'span_id', spans.map((s) => s.id))).map((r) => [`${r.span_id}:${r.item_type}`, r.span_content_sha256]))
} catch (e) { if (!missingTable(e)) throw e }
const structPending = new Set()
if (fs.existsSync(dir)) for (const f of fs.readdirSync(dir).filter((x) => /^struct-chunk-\d+\.json$/.test(x))) for (const it of readJson(path.join(dir, f)).items) structPending.add(`${it.item_id}:${it.item_type}`)
const structJudge = []

const pending = new Set()
if (fs.existsSync(dir)) for (const f of fs.readdirSync(dir).filter((x) => /^chunk-\d+\.json$/.test(x))) for (const it of readJson(path.join(dir, f)).items) pending.add(it.item_id)

const stats = { articles: ids.length, articles_found: arts.size, articles_no_ledger: 0, spans: spans.length, already: 0, not_passage: 0, by_rule: { type: 0, genre_1_1: 0, seed_card: 0 }, to_judge: 0, already_in_chunk: 0, register: {}, mode: {}, field: {} }
const decided = []
const judge = []
const withLedger = new Set(ledgers.map((l) => l.article_id))
stats.articles_no_ledger = ids.filter((id) => !withLedger.has(id)).length
for (const s of spans) {
  const art = arts.get(ledgerOf.get(s.ledger_id)?.article_id)
  const m = mapLedgerSpan(s)
  stats.mode[m.mode ?? 'unmapped'] = (stats.mode[m.mode ?? 'unmapped'] ?? 0) + 1
  stats.field[m.field ?? 'unmapped'] = (stats.field[m.field ?? 'unmapped'] ?? 0) + 1
  const spec = art?.composed_spec ?? {}
  const type = typeOf(spec, bankType.get(art?.id))
  const codes = structureCodesFor(s, type, reqByType, { haveSha: haveStruct.get(`${s.id}:${type}`) ?? null, inChunk: structPending.has(`${s.id}:${type}`) })
  if (codes) structJudge.push({ span: s, art, type, codes })
  const d = decideSpan(s, { spec, bankType: bankType.get(art?.id), haveSha: have.get(s.id) ?? null, cardRegister: cardReg.get(spec.seed_card_id) ?? null, inChunk: pending.has(s.id) })
  if (d.action === 'skip') { stats[d.reason]++; continue }
  if (d.action === 'decided') {
    stats.by_rule[d.rule]++
    stats.register[d.register] = (stats.register[d.register] ?? 0) + 1
    decided.push({ span_id: s.id, span_content_sha256: s.span_content_sha256, register: d.register, reason_ko: d.reason_ko, run_id: run })
    continue
  }
  stats.to_judge++
  judge.push({ span: s, art })
}

let inserted = null
let chunks = 0
let structChunks = 0
if (COMMIT) {
  if (decided.length) {
    const at = new Date().toISOString()
    const { error } = await db.from('source_span_register').upsert(decided.map((r) => ({ ...r, judged_at: at })), { onConflict: 'span_id', ignoreDuplicates: true })
    if (error) throw error
    inserted = decided.length
  } else inserted = 0
  const items = []
  for (const { span, art } of judge) {
    const text = L.ledgerSpanText(art?.content ?? '', span)
    if (!text) continue
    items.push({ item_id: span.id, span_content_sha256: span.span_content_sha256, passage: text })
  }
  if (items.length) {
    fs.mkdirSync(dir, { recursive: true })
    let n = fs.readdirSync(dir).filter((x) => /^chunk-\d+\.json$/.test(x)).length
    for (const part of chunkList(items)) {
      n++
      chunks++
      writeJson(path.join(dir, `chunk-${String(n).padStart(2, '0')}.json`), { run, rubric: REGISTER_RUBRIC, values: REGISTERS, items: part })
    }
  }
  const sItems = []
  for (const { span, art, type, codes } of structJudge) {
    const text = L.ledgerSpanText(art?.content ?? '', span)
    if (!text) continue
    sItems.push({ item_id: span.id, item_type: type, span_content_sha256: span.span_content_sha256, codes, passage: text })
  }
  if (sItems.length) {
    fs.mkdirSync(dir, { recursive: true })
    let n = fs.readdirSync(dir).filter((x) => /^struct-chunk-\d+\.json$/.test(x)).length
    for (const part of chunkList(sItems)) {
      n++
      structChunks++
      writeJson(path.join(dir, `struct-chunk-${String(n).padStart(2, '0')}.json`), {
        run, rubric: STRUCTURE_RUBRIC,
        answer: '코드마다 met(본문에 있음) · missing(없음) · unsure(애매) 가운데 하나에 넣는다 · 주어진 codes 를 하나도 빠뜨리지 않는다 · reason_ko 한두 문장(문장 번호로 · 본문을 옮겨 적지 않음)',
        items: part,
      })
    }
  }
}
console.log(JSON.stringify({ run, commit: COMMIT, ...stats, decided: decided.length, inserted, judge_chunks: chunks, structure_to_judge: structJudge.length, structure_chunks: structChunks, dir: chunks || structChunks ? dir : null }))
if (!COMMIT && judge.length) console.log(`판정 필요 ${judge.length}구간 — --commit 이면 ${dir} 에 청크(register-export 꼴)를 쓴다 → 판정자 chunk-NN.out.json → register-import.mjs --run ${run} --commit`)
