// scripts/textbook/bank-ledger-select.mjs
//
// **생산 줄의 글 고르기 — 원장에서 읽는다(S31).** 글의 상태(준비/대기)가 아니라 원천 원장의 구간으로 고른다.
// 규칙은 packages/.../textbook/ledger-line.ts (근거 _f/LINE_LEDGER_RULE.md):
//   자체 작성 글(source = original) · 판정 use · 지문 구간 · 구간 수준 = 기준의 학년(kice3 → H3) · 그 유형에 맞음(item_types = yes) ·
//   구간 낱말 평균이 자리 범위 안 · 지문 낱말 수가 형식 관문의 창 안 · 판정한 본문 = 지금 본문 · 구간 글자의 해시가 원장과 같음.
// 지문은 글 전체가 아니라 **구간의 글자 그대로**다. 한 글은 한 유형에만(유형 사이 수를 맞춰 번갈아).
// 내보낸 파일은 item-drain-export.mjs --ledger-spans <파일> 이 읽는다(문항 쓰는 쪽에 구간의 깊은 값을 함께 준다).
// 조회만 한다. 재실행 안전: 같은 원장 · 같은 인자 → 같은 목록(글 id 차례).
//
// 실행:
//   pnpm dlx tsx scripts/textbook/bank-ledger-select.mjs --basis kice3 --types topic,main_point --band 6 --need 40 --out <파일.json>   (S48: 띠 길 기본)
//     [--exclude <글 id 목록 JSON>]   이미 다른 자리가 쓴 글을 뺀다(여러 파일은 쉼표로)
//   --types order_choice 는 순서 다섯 선지형 — 고른 구간에 문장 목록을 싣는다(bank-order-drain.mjs 가 읽는다)
//   --types long_reference 는 장문 지칭 — 원장 1.1 item_types 에 지칭 열쇠가 없어 이야기 구간(갈래 narrative 또는 짜임 story_arc)으로 고른다(bank-reference-drain.mjs)
//   --types insert 는 문장 넣기 — 고른 구간에 문장 목록과 원장의 삽입 후보를 싣는다(bank-insert-drain.mjs 가 읽는다)
//   --types irrelevant 는 무관한 문장(수능 35번) — 고른 구간에 문장 목록을 싣는다(bank-irrelevant-drain.mjs 가 읽는다)

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

import { arg, selectIn, serviceDb, writeJson } from './_bank.mjs'
import { articleRoots } from './_family.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const L = await import(pathToFileURL(path.join(ROOT, 'packages/library-pipeline/src/textbook/ledger-line.ts')).href)
const G = await import(pathToFileURL(path.join(ROOT, 'packages/library-pipeline/src/textbook/passage-gate.ts')).href)
const { itemWordSpec, isPrintablePassage, firstDefect } = await import('@vocaflow/library-pipeline')

const basis = arg('basis')
const vl = String(arg('vl') ?? '').split(',').map(Number)
const types = String(arg('types') ?? '').split(',').map((s) => s.trim()).filter(Boolean)
const band = Number(arg('band'))
const need = Number(arg('need') ?? 40)
const out = arg('out')
// S34 지문 관문: --passage-gate 면 지문 관문(bank_passage_review)의 지금 판정이 pass 인 구간만 고른다(판정이 없거나 light_fix · reject 면 뺀다).
//   S35: 지금 판정 = 모델별 마지막 판정을 합친 것(둘 다 reject → reject · 둘 다 pass → pass · 그 밖 light_fix · 한 모델뿐이면 그 판정).
const PASSAGE_GATE = process.argv.includes('--passage-gate')
// S48 띠 길이 기본(사용자 결정 2026-11-18 21:57 · 생산 기준 = 실제 시험 띠): 학년 기준을 실제 시험 띠(source_ledger_span_band)로 —
//   고1 = hak1 · 고2 = hak2 · 고3·수능 = top 와 정확히 같은 띠만(이웃 띠 · below · above 안 됨) · 띠 판정이 없는 구간은 뺀다(no_band).
//   낱말 평균 범위 거름(--vl)은 띠와 함께 쓰면 고1 · 고2 띠 안 구간의 60% 이상을 잘못 버려(G5 · S43) 기본으로 끈다 — 낱말 평균은 목록에 기록만 한다.
//   지문 낱말 수 창(형식 관문의 자)은 그대로다(창 밖 지문은 문항이 돼도 책에 못 실린다).
//   예전 규칙: --level-rule(1.1 수준 · --vl 필요) · 띠 길에서 낱말 범위를 다시 켜려면 --vocab-range(--vl 필요).
//   --band-ruler <판>(기본 exam-band-2.1) · 띠 값은 판정한 구간 해시가 지금 구간과 같을 때만 쓴다.
const BAND_RULE = !process.argv.includes('--level-rule')
const BAND_RULER = arg('band-ruler') ?? 'exam-band-2.1'
// LONG_A 8 「기초」 자리: --band-target below — 기준 띠 대신 below(기준보다 쉬운 글) 구간만(띠 길에서만)
const BAND_TARGET = arg('band-target') === 'below' ? 'below' : undefined
if (arg('band-target') && !BAND_TARGET) throw new Error('--band-target 는 below 만')
const SKIP_VOCAB = BAND_RULE ? !process.argv.includes('--vocab-range') : process.argv.includes('--no-vocab-range')
if (!L.LEDGER_LEVEL_FOR_BASIS[basis] || (!SKIP_VOCAB && (vl.length !== 2 || !vl.every(Number.isFinite))) || !types.length || !Number.isInteger(band) || !out) {
  console.error('--basis <g1|g2|kice3> --types <유형,…> --band <학년 밴드> --out <파일> 이 필요하다(낱말 범위를 쓰면 --vl <아래,위> 도)')
  process.exit(2)
}
console.log(`고르기 규칙: ${BAND_RULE ? `실제 시험 띠(${BAND_RULER} · ${BAND_TARGET ?? L.LEDGER_BAND_FOR_BASIS[basis]} 만)` : '1.1 수준(예전)'} · 낱말 범위 ${SKIP_VOCAB ? '끔' : `켬(${vl.join('~')})`}`)
// --words <아래,위>: 지문 낱말 수 창을 그 값으로 바꾼다(형식 관문의 자 대신). 장문 지칭(long_reference)의 기본 창은 장문 260~400어라
//   원장 구간이 거의 닿지 않는다 — 학평 단일 지문 지칭(150~260어 안팎)을 고를 때 쓴다. 바꾼 창은 목록 머리에 찍힌다.
const WORDS = arg('words') ? (([min, max]) => ({ min, max }))(String(arg('words')).split(',').map(Number)) : null
if (WORDS && !(WORDS.min > 0 && WORDS.max > WORDS.min)) throw new Error('--words <아래,위> 가 바르지 않다')
if (WORDS) console.log(`지문 낱말 수 창: ${WORDS.min}~${WORDS.max}(--words)`)
const exclude = new Set(String(arg('exclude') ?? '').split(',').filter(Boolean).flatMap((f) => JSON.parse(fs.readFileSync(f, 'utf8')).map((x) => String(x?.article_id ?? x))))

const db = await serviceDb()
// 원장 전체를 고유 키 차례로 읽는다(1,000행에서 잘리지 않게).
async function readAll(table, columns, filter) {
  const rows = []
  let last = null
  for (;;) {
    let q = filter(db.from(table).select(columns)).order('id').limit(1000)
    if (last) q = q.gt('id', last)
    const { data, error } = await q
    if (error) throw new Error(`${table}: ${error.message}`)
    rows.push(...data)
    if (data.length < 1000) break
    last = data[data.length - 1].id
  }
  return rows
}
const ledger = await readAll('source_ledger', 'id, article_id, rubric_version, decision, content_sha256', (q) => q.in('rubric_version', L.LEDGER_RUBRICS))
const spans = await selectIn(
  db,
  'source_ledger_span',
  'id, ledger_id, span_index, para_from, para_to, sentence_from, sentence_to, passage, level, mean_v, word_count, edit_need, self_contained, item_types, deep, span_content_sha256, genre, domain, structure',
  'ledger_id',
  ledger.map((l) => l.id),
)
const arts = new Map((await selectIn(db, 'library_articles', 'id, title, source, status, content, display_only', 'id', [...new Set(ledger.map((l) => l.article_id))])).map((a) => [a.id, a]))
const had = await selectIn(db, 'csat_dcp_items', 'id, ref_id, type, paragraph_idx', 'ref_id', [...arts.keys()])
const hasType = new Map()
// 문장 넣기는 옛 결정론 문항(문단 번호 0…)이 준비 글 대부분에 붙어 있다 — 원장 길의 문항은 문단 번호 LEDGER_INSERT_PARAGRAPH_IDX 로 따로 넣으므로 그것만 「이미 있음」 으로 센다.
// 어휘(vocab_choice · S47)도 옛 결정론 문항이 글마다 붙어 있다 — 원장 길 문항(문단 번호 LEDGER_VOCAB_PARAGRAPH_IDX)만 센다.
// 무관한 문장(irrelevant)도 옛 결정론 문항(남의 글 문장을 끼운 것 · 문단 번호 0…)이 있다 — 원장 길 문항(LEDGER_IRRELEVANT_PARAGRAPH_IDX)만 센다.
// 장문 지칭(long_reference)도 옛 문항(문단 번호 0)과 갈라 원장 길 문항(LEDGER_REFERENCE_PARAGRAPH_IDX)만 센다.
for (const r of had) if ((r.type !== 'insert' || r.paragraph_idx === L.LEDGER_INSERT_PARAGRAPH_IDX) && (r.type !== 'vocab_choice' || r.paragraph_idx === L.LEDGER_VOCAB_PARAGRAPH_IDX) && (r.type !== 'irrelevant' || r.paragraph_idx === L.LEDGER_IRRELEVANT_PARAGRAPH_IDX) && (r.type !== 'order_choice' || r.paragraph_idx === L.LEDGER_ORDER_PARAGRAPH_IDX) && (r.type !== 'long_reference' || r.paragraph_idx === L.LEDGER_REFERENCE_PARAGRAPH_IDX)) hasType.set(r.ref_id, (hasType.get(r.ref_id) ?? new Set()).add(r.type))

// 지문 관문의 판정(--passage-gate 일 때만 읽는다)
const gateRows = PASSAGE_GATE ? await selectIn(db, 'bank_passage_review', 'id, passage_sha256, verdict, created_at, reviewer_model', 'passage_sha256', [...new Set(spans.map((s) => s.span_content_sha256))]) : []
const bandRows = BAND_RULE ? (await selectIn(db, 'source_ledger_span_band', 'span_id, ruler_version, span_content_sha256, exam_band, band_fit', 'span_id', spans.map((s) => s.id))).filter((b) => b.ruler_version === BAND_RULER) : []
const bandOf = new Map(bandRows.map((b) => [b.span_id, b]))
const drop = {}
const no = (k) => void (drop[k] = (drop[k] ?? 0) + 1)
const byLedger = new Map(ledger.map((l) => [l.id, l]))
const picked = []
const count = Object.fromEntries(types.map((t) => [t, 0]))
const usedArticle = new Set()
// S50(F 의 A-F1): 「이미 쓴 글」 을 글 가족(adapted_from_id 의 뿌리)으로 본다 — 고친 글(fix-…) · 원래 글이 서로 다른 권에 실리지 않게
const rootOf = await articleRoots(db, [...arts.keys(), ...exclude])
const familyRoot = (id) => rootOf.get(String(id)) ?? String(id)
const excludeRoots = new Set([...exclude].map(familyRoot))
const ordered = [...spans].sort((a, b) => {
  const x = String(byLedger.get(a.ledger_id).article_id).localeCompare(String(byLedger.get(b.ledger_id).article_id))
  // S36: 같은 글이면 재분할 토막(1.1-sub)을 먼저 본다 — 한 글은 한 번만 쓰이므로 토막이 맞으면 토막이 뽑힌다.
  const r = L.LEDGER_RUBRICS.indexOf(byLedger.get(a.ledger_id).rubric_version) - L.LEDGER_RUBRICS.indexOf(byLedger.get(b.ledger_id).rubric_version)
  return x || r || a.span_index - b.span_index
})
for (const s of ordered) {
  if (picked.length >= need) break
  const l = byLedger.get(s.ledger_id)
  const a = arts.get(l.article_id)
  if (!a || a.source !== 'original') { no('자체 작성 글이 아님'); continue }
  if (a.display_only || !String(a.content ?? '').trim()) { no('본문 없음 · 표시 전용'); continue }
  if (exclude.has(String(a.id)) || usedArticle.has(a.id)) { no('이미 쓴 글'); continue }
  if (excludeRoots.has(familyRoot(a.id)) || usedArticle.has(familyRoot(a.id))) { no('이미 쓴 글의 가족(고친 글 · 원래 글)'); continue }
  const bandRow = bandOf.get(s.id)
  const facts = { ...s, decision: l.decision, rubric_version: l.rubric_version, band: bandRow && bandRow.span_content_sha256 === s.span_content_sha256 ? bandRow : null }
  // 수를 맞춰 번갈아: 맞는 유형 가운데 지금까지 덜 뽑힌 것.
  const fits = types.map((t) => ({ t, fit: L.ledgerSpanFit(facts, t, { basis, vlRange: SKIP_VOCAB ? [0, 99] : vl, words: WORDS ?? itemWordSpec(t, band),bandRule: BAND_RULE, bandTarget: BAND_TARGET, skipVocabRange: SKIP_VOCAB }) }))
  const able = fits.filter((f) => f.fit.ok && !(hasType.get(a.id)?.has(f.t)))
  if (!able.length) {
    const first = fits.find((f) => !f.fit.ok)
    no(first ? `구간 조건: ${first.fit.reason}` : '그 유형의 옛 문항 있음')
    continue
  }
  if (L.sha256Hex(a.content) !== l.content_sha256) { no('본문이 판정 뒤에 바뀜'); continue }
  if (PASSAGE_GATE) {
    // S35: 두 모델 교차 — 모델별 마지막 판정을 합친 「지금 판정」(passage-gate.ts currentGate)
    const latest = G.currentGate(gateRows, s.span_content_sha256)
    if (!G.gateAllowsItems(latest)) { no(`지문 관문: ${latest?.verdict ?? '판정 없음'}`); continue }
  }
  const text = L.ledgerSpanText(a.content, s)
  if (!text || L.sha256Hex(text) !== s.span_content_sha256) { no('구간 글자가 원장과 다름'); continue }
  if (!isPrintablePassage(text)) { no('인쇄할 수 없는 자국'); continue }
  if (firstDefect(text)) { no('추출 결함'); continue }
  const type = able.sort((x, y) => count[x.t] - count[y.t] || types.indexOf(x.t) - types.indexOf(y.t))[0].t
  // 문장 넣기(S33): 구간이 5~10문장 · 문장마다 6낱말 이상이고, 문장을 이으면 구간과 낱말까지 같아야 한다(문단 나눔은 편다).
  // 뺄 문장의 후보는 원장의 삽입 후보(deep.insert_candidates) 가운데 자리 1~5 인 것 — 없으면 집필 쪽이 고른다.
  let insert = null
  if (type === 'insert') {
    const sentences = L.insertSentences(text)
    if (!sentences) { no('문장 넣기: 5~10문장 · 문장마다 6낱말 이상이 아님'); continue }
    const ids = L.ledgerParagraphs(a.content).filter((p) => p.n >= s.para_from && p.n <= s.para_to).flatMap((p) => L.ledgerSentences(p.text, p.n).map((x) => x.id))
    const first = ids.indexOf(s.sentence_from)
    const candidates = (Array.isArray(s.deep?.insert_candidates) ? s.deep.insert_candidates : [])
      .map((c) => ({ position: ids.indexOf(c?.sentence_id) - first, clue: c?.clue?.phrase ?? null }))
      .filter((c) => c.position >= 1 && c.position <= 5 && c.position < sentences.length)
    insert = { sentences, candidates, normalized_sha256: L.sha256Hex(L.insertNormalized(text)) }
  }
  // 무관한 문장: 구간이 5~8문장 · 문장마다 6낱말 이상 — 앞 문장들이 도입, 마지막 넷이 번호 문장이 된다(끼울 문장은 bank-irrelevant-drain 의 집필이 쓴다).
  let irrelevant = null
  if (type === 'irrelevant') {
    const sentences = L.irrelevantSentences(text)
    if (!sentences) { no('무관한 문장: 5~8문장 · 문장마다 6낱말 이상이 아님'); continue }
    irrelevant = { sentences, normalized_sha256: L.sha256Hex(L.insertNormalized(text)) }
  }
  // 순서 다섯 선지형(order_choice): 구간이 6~14문장이고 문장을 이으면 구간과 같아야 한다(문단 나눔은 편다). 자를 자리는 집필 쪽이 고른다.
  let order = null
  if (type === 'order_choice') {
    const sentences = L.orderSentences(text)
    if (!sentences) { no('순서: 6~14문장이 아님'); continue }
    order = { sentences, normalized_sha256: L.sha256Hex(L.insertNormalized(text)) }
  }
  count[type]++
  usedArticle.add(a.id)
  usedArticle.add(familyRoot(a.id))
  picked.push({
    article_id: a.id,
    type,
    passage: text,
    ledger: { ledger_id: l.id, span_id: s.id, rubric: l.rubric_version, content_sha256: l.content_sha256, span_content_sha256: s.span_content_sha256, level: s.level, mean_v: s.mean_v, word_count: s.word_count, edit_need: s.edit_need, article_status: a.status, genre: s.genre ?? null, structure: s.structure ?? null },
    deep: L.makerDeep(type, s.deep),
    ...(insert ? { insert } : {}),
    ...(irrelevant ? { irrelevant } : {}),
    ...(order ? { order } : {}),
  })
}
writeJson(out, picked)
console.log(`원장 글 ${ledger.length} · 구간 ${spans.length} → 고른 구간 ${picked.length}(${Object.entries(count).map(([t, n]) => `${t} ${n}`).join(' · ')})`)
console.log(`  글 상태: ${Object.entries(picked.reduce((m, p) => ((m[p.ledger.article_status] = (m[p.ledger.article_status] ?? 0) + 1), m), {})).map(([k, n]) => `${k} ${n}`).join(' · ') || '-'}`)
console.log('  뺀 것(첫 이유):')
for (const [k, n] of Object.entries(drop).sort((a, b) => b[1] - a[1])) console.log(`    ${String(n).padStart(5)}  ${k}`)
console.log(`  → ${out}`)
