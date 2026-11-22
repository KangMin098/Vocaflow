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
//
// 실행(cwd = D:/workspace/Vocaflow-main-serving):
//   pnpm dlx tsx D:/workspace/Vocaflow-source-admin/scripts/source-genre/attach-genre.mjs --ids-file <_f/W_<무리>-ids.json> [--run genre-<무리>] [--commit]

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

import { arg, flag, readJson, selectIn, serviceDb, writeJson } from '../textbook/_bank.mjs'
import { chunkList } from './_genre.mjs'
import { GENRE_TO_REGISTER, mapLedgerSpan } from './_ledger-map.mjs'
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

/** 유형 → register(규칙이 하나로 서는 유형만). */
export const TYPE_REGISTER = { purpose: 'notice', mood: 'story', long_reference: 'story', emotion: 'story', reference: 'story', refer: 'story' }
const TYPE_REASON = { notice: '유형 규칙 — 목적 유형(받는 이가 정해진 편지 · 공지 꼴)', story: '유형 규칙 — 심경 · 장문 유형(인물 · 사건 이야기 꼴)' }
const GENRE_REASON = { story: '1.1 갈래 narrative → 이야기 꼴', notice: '1.1 갈래 letter_notice → 안내 · 편지 꼴', news: '1.1 갈래 news_report → 기사 꼴', academic: '1.1 갈래 research_report → 학술 꼴' }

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
  if (have.get(s.id) === s.span_content_sha256) { stats.already++; continue }
  if (!s.passage) { stats.not_passage++; continue }
  const spec = art?.composed_spec ?? {}
  const type = spec.slot?.item_type ?? spec.target_type ?? bankType.get(art?.id) ?? null
  let reg = TYPE_REGISTER[type] ?? null
  let why = reg ? `${TYPE_REASON[reg]}(${type})` : null
  let rule = reg ? 'type' : null
  if (!reg && GENRE_TO_REGISTER[s.genre]) { reg = GENRE_TO_REGISTER[s.genre]; why = GENRE_REASON[reg]; rule = 'genre_1_1' }
  if (!reg && REGISTERS.includes(cardReg.get(spec.seed_card_id))) { reg = cardReg.get(spec.seed_card_id); why = `씨앗 카드 판정 값(${reg}) — 같은 뼈대로 다시 쓴 글`; rule = 'seed_card' }
  if (reg) {
    stats.by_rule[rule]++
    stats.register[reg] = (stats.register[reg] ?? 0) + 1
    decided.push({ span_id: s.id, span_content_sha256: s.span_content_sha256, register: reg, reason_ko: why, run_id: run })
    continue
  }
  if (pending.has(s.id)) { stats.already_in_chunk++; continue }
  stats.to_judge++
  judge.push({ span: s, art })
}

let inserted = null
let chunks = 0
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
}
console.log(JSON.stringify({ run, commit: COMMIT, ...stats, decided: decided.length, inserted, judge_chunks: chunks, dir: chunks ? dir : null }))
if (!COMMIT && judge.length) console.log(`판정 필요 ${judge.length}구간 — --commit 이면 ${dir} 에 청크(register-export 꼴)를 쓴다 → 판정자 chunk-NN.out.json → register-import.mjs --run ${run} --commit`)
