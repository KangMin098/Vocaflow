// scripts/textbook/bank-insert-edit.mjs
//
// **문장 넣기 — 「자체글 다듬기」 길(S47).** 원장 구간 그대로는 연결 장치가 약해 자리가 하나로 정해지지 않았다(S45 시험 1/16).
// 우리가 쓴 글(자체 작성 · 새 지문 · 고친 글)은 지문을 고칠 수 있으므로, 뺄 문장 앞뒤에 지시어 · 대명사 · 연결어 단서가
// **양쪽에** 생기도록 낱말 몇 개를 다듬고(문장 수 · 문단 수 그대로 · 낱말 수 ±15% 안) 그 다듬은 글을 **새 글**로 넣는다.
// 원래 글 · 원장 · 문항은 그대로다(기존 행 수정 0). 새 글은 원장 판정 전이라 K1 ①(출처)이 서지 않는다 — 시험(검수 통과율)은 잴 수 있고,
// 품목으로 열려면 새 글의 원장 판정(작업 G 의 1.1 길)과 지문 관문(교차)이 먼저다.
//
//   ① --export --spans <bank-ledger-select 의 목록(--types insert)> --dir <폴더> [--size 8] [--need 16] [--prefer-structure story_arc,process_sequence]
//        → chunk-NN.json : 과제 { article_id, passage, sentences[], candidates[], deep, ledger, changes: [], position: 0, rationale_ko: '' }
//        집필 세션이 changes([{ before, after, why_ko }] — before 는 지문에 정확히 한 번) · position(다듬은 글에서 뺄 문장 번호 1~5) · rationale_ko 를 채운다.
//   ② --import --dir <폴더> --band <밴드> --bank-run <실행> --maker-model claude|codex --maker-session <세션> [--maker-batch <자리>] [--commit]
//        새 글(library_articles · source_id original:ins-<구간 id> · status queued · adapted_from_id) + 문항(csat_dcp_items insert · 문단 번호 900)
//        + 은행 후보 행(review_summary.source.basis = 'edited') · 다듬은 글의 관문용 목록 <폴더>/gate-spans.json(bank-passage-gate --spans 로).
// 재실행 안전: 같은 입력 → 같은 새 글 id(stableUuid) · 이미 있는 source_id 의 글 · 이미 있는 문항은 건너뛴다.

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

import { arg, flag, readJson, selectIn, serviceDb, writeJson } from './_bank.mjs'
import { applyChanges } from './_lightfix.mjs'
import { sha256, stableUuid } from './_newtext.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const L = await import(pathToFileURL(path.join(ROOT, 'packages/library-pipeline/src/textbook/ledger-line.ts')).href)

const dir = arg('dir')
if (!dir || (!flag('export') && !flag('import'))) {
  console.error('--export 또는 --import 와 --dir <폴더> 가 필요하다')
  process.exit(2)
}
const DIR = path.resolve(dir)
const chunkFiles = () => (fs.existsSync(DIR) ? fs.readdirSync(DIR).filter((f) => /^chunk-\d+\.json$/.test(f)).sort() : [])
const outFiles = () => (fs.existsSync(DIR) ? fs.readdirSync(DIR).filter((f) => /^chunk-\d+\.out\.json$/.test(f)).sort() : [])
const words = (t) => String(t).split(/\s+/).filter(Boolean).length

if (flag('export')) {
  const spans = readJson(arg('spans')).filter((r) => r.type === 'insert' && r.insert && typeof r.passage === 'string')
  const size = Number(arg('size') ?? 8)
  const need = Number(arg('need') ?? 16)
  const pending = new Set([...chunkFiles(), ...outFiles()].flatMap((f) => readJson(path.join(DIR, f)).map((t) => String(t.article_id))))
  // LONG_A 6: --prefer-structure story_arc,process_sequence — 그 짜임(원장 structure)의 구간을 먼저(이야기 · 과정 글은 지칭이 한 자리 건너 이어지기 어렵다)
  const prefer = String(arg('prefer-structure') ?? '').split(',').map((s) => s.trim()).filter(Boolean)
  const rank = (r) => (prefer.length && prefer.includes(String(r.ledger?.structure ?? '')) ? 0 : 1)
  const todo = spans.filter((r) => !pending.has(String(r.article_id))).sort((a, b) => rank(a) - rank(b)).slice(0, need)
  const start = Math.max(0, ...[...chunkFiles(), ...outFiles()].map((f) => Number(f.slice(6, 8)) + 1))
  const tasks = todo.map((r) => ({
    article_id: r.article_id,
    type: 'insert',
    stem_ko: '글의 흐름으로 보아, 주어진 문장이 들어가기에 가장 적절한 곳은?',
    guide:
      '이 글은 우리가 쓴 글이라 **지문을 조금 다듬을 수 있다.** 뺄 문장 하나를 정하고, 그 문장이 들어갈 자리가 하나뿐이 되도록 단서를 **양쪽에** 둔다: ' +
      '뺄 문장 안에 앞 문장을 받는 말(지시어 · 대명사 · 연결어 · 앞 문장의 낱말을 되받는 명사구)을, 그리고 뒤 문장 첫머리에 뺄 문장을 받는 말을 둔다. ' +
      '다른 자리(특히 바로 앞뒤 자리와 맨 끝)에 넣으면 지칭이 끊기거나 대조가 어긋나게 만든다. ' +
      // LONG_A 6(S47 시험 6/16 의 까닭 「한 자리 건너서도 지칭된다 · 첫 문장의 쟁점도 받을 수 있다」): 앞 단서를 좁힌다
      '**뺄 문장은 바로 앞 문장에만 처음 나오는 새 지시 대상을 받아야 한다** — 그 대상(사람 · 사물 · 사건 · 수치 · 단계)이 앞 문장에서 처음 등장하고, 그보다 앞 문장들에는 없어야 한다. ' +
      '글 전체의 쟁점 · 주제어 · 여러 문장에 되풀이되는 낱말을 받는 문장(「This idea」 「such a view」 「the problem」 처럼 어느 자리에서도 읽히는 말)은 고르지 않는다. ' +
      '뒤 문장 첫머리의 말도 뺄 문장에만 있는 대상을 받게 한다. 이야기 · 과정(차례가 있는 글)이면 시간 · 단계 순서를 단서로 쓴다. ' +
      '`changes` 는 [{ before, after, why_ko }] — before 는 지금 지문에 **정확히 한 번** 나오는 글자, after 는 바꿀 글자다. 문장을 더하거나 빼지 않는다(문장 수 · 문단 수 그대로) · 낱말 수는 ±15% 안 · 논지 · 사실은 바꾸지 않는다. ' +
      '`position` 은 다듬은 글을 문장으로 갈랐을 때 뺄 문장의 번호(0부터 · 1~5 만). `rationale_ko` 는 한국어 2~4문장: 양쪽 단서(영어를 따옴표로 그대로 인용)와 다른 자리가 왜 안 되는지. ' +
      '다듬어도 자리가 하나로 정해지지 않으면 과제를 결과에서 뺀다.',
    passage: r.passage,
    sentences: r.insert.sentences,
    candidates: r.insert.candidates,
    deep: r.deep,
    ledger: r.ledger,
    // ↓ 여기를 채운다
    changes: [],
    position: 0,
    rationale_ko: '',
  }))
  for (let i = 0; i < tasks.length; i += size) writeJson(path.join(DIR, `chunk-${String(start + i / size).padStart(2, '0')}.json`), tasks.slice(i, i + size))
  console.log(`문장 넣기(다듬기) — 목록 ${spans.length} · **쓸 몫 ${tasks.length}** → 청크 ${Math.ceil(tasks.length / size)}개  ${path.relative(process.cwd(), DIR)}`)
  process.exit(0)
}

// ── 적재 ──────────────────────────────────────────────────────────────────
const BAND = Number(arg('band'))
const RUN = arg('bank-run')
const MODEL = String(arg('maker-model') ?? '').toLowerCase()
const SESSION = arg('maker-session')
if (!Number.isInteger(BAND) || !RUN || !/^[A-Za-z0-9-]{3,64}$/.test(RUN) || !['claude', 'codex'].includes(MODEL) || !SESSION) {
  console.error('--band <밴드> --bank-run <실행> --maker-model claude|codex --maker-session <세션> 이 필요하다')
  process.exit(2)
}
const db = await serviceDb()
const rows = outFiles().flatMap((f) => readJson(path.join(DIR, f)).map((r) => ({ ...r, __file: f })))
const parents = new Map((await selectIn(db, 'library_articles', 'id, title, source, source_id', 'id', [...new Set(rows.map((r) => String(r.article_id)))])).map((a) => [a.id, a]))
const plans = []
const skipped = []
for (const r of rows) {
  const why = []
  const parent = parents.get(String(r.article_id))
  if (!parent || parent.source !== 'original') why.push('원래 글이 자체 작성 글이 아니다')
  if (!r.ledger?.span_id) why.push('구간 출처가 없다')
  const edited = applyChanges(r.passage, Array.isArray(r.changes) ? r.changes : [])
  if (edited == null) why.push('바꾼 것을 지문에 댈 수 없다(before 가 없거나 두 번)')
  const sentences = edited == null ? null : L.insertSentences(edited)
  if (edited != null && !sentences) why.push('다듬은 글이 5~10문장 · 문장마다 6낱말 이상이 아니다')
  const before = L.insertSentences(r.passage)
  if (sentences && before && sentences.length !== before.length) why.push(`문장 수가 달라졌다(${before.length} → ${sentences.length})`)
  if (edited != null && Math.abs(words(edited) - words(r.passage)) > Math.ceil(words(r.passage) * 0.15)) why.push('낱말 수가 15% 넘게 달라졌다')
  if (edited != null && String(r.passage).split(/\n\s*\n/).length !== edited.split(/\n\s*\n/).length) why.push('문단 수가 달라졌다')
  const position = Number(r.position)
  const payload = sentences && Number.isInteger(position) ? L.buildInsertPayload(sentences, position) : null
  if (payload) why.push(...L.checkLedgerInsertItem({ payload, position, rationale_ko: r.rationale_ko }))
  if (why.length) { skipped.push([r.article_id, why.join(' / ')]); continue }
  const sourceId = `original:ins-${r.ledger.span_id}`
  plans.push({
    r, payload, position, edited,
    article: {
      id: stableUuid(sourceId), source: 'original', source_id: sourceId, title: parent.title, content: edited,
      license: 'CC0-1.0 (Vocaflow Original)', license_class: 'cc0', copyright_safe_in_kr: true, display_only: false, language: 'en',
      word_count: words(edited), status: 'queued', adapted_from_id: parent.id,
      composed_spec: { written_by: 'insert-edit', track: 'csat_korean', maker_session: SESSION, edited_from: { article_id: parent.id, source_id: parent.source_id, ledger_id: r.ledger.ledger_id, span_id: r.ledger.span_id, rubric: r.ledger.rubric, span_content_sha256: r.ledger.span_content_sha256 }, changes: r.changes, purpose: '문장 넣기 자리 단서(S47)' },
    },
  })
}
const existing = new Set((await selectIn(db, 'library_articles', 'id, source_id', 'id', plans.map((p) => p.article.id))).map((a) => a.id))
const fresh = plans.filter((p) => !existing.has(p.article.id))
console.log(`문장 넣기(다듬기) · V${BAND} — 채운 것 ${rows.length} · 넣을 수 있는 것 ${plans.length} · **건너뛴 것 ${skipped.length}** · 이미 있는 글 ${plans.length - fresh.length} · **새로 넣을 것 ${fresh.length}**`)
for (const [who, m] of skipped) console.log(`    · ${String(who).slice(0, 8)}: ${m}`)
const byPos = [1, 2, 3, 4, 5].map((p) => fresh.filter((x) => x.position === p).length)
console.log(`  정답 자리 분포 ${byPos.join(' · ')} · 바꾼 곳 평균 ${(fresh.reduce((s, x) => s + (x.r.changes?.length ?? 0), 0) / Math.max(1, fresh.length)).toFixed(1)}`)
writeJson(path.join(DIR, 'gate-spans.json'), plans.map((p) => ({ article_id: p.article.id, type: 'insert', passage: p.edited, ledger: { span_id: null } })))
if (!flag('commit')) {
  console.log('--commit 을 붙이면 적재한다. 관문용 목록: ' + path.relative(process.cwd(), path.join(DIR, 'gate-spans.json')))
  process.exit(0)
}
const batchId = stableUuid(`batch|insert-edit|${path.basename(DIR)}`)
const { data: haveBatch, error: eb } = await db.from('article_compose_batches').select('id').eq('id', batchId).maybeSingle()
if (eb) throw new Error(`article_compose_batches: ${eb.message}`)
if (!haveBatch) {
  const { error } = await db.from('article_compose_batches').insert({ id: batchId, topic: `문장 넣기 다듬은 글(S47) — ${fresh.length}편(원장 판정 전)`, status: 'done' })
  if (error) throw new Error(`묶음 넣기: ${error.message}`)
}
if (fresh.length) {
  const { error: ea } = await db.from('library_articles').insert(fresh.map((p) => ({ ...p.article, compose_batch_id: batchId })))
  if (ea) throw new Error('library_articles: ' + ea.message)
}
const back = await selectIn(db, 'library_articles', 'id, content, status, source, adapted_from_id', 'id', fresh.map((p) => p.article.id))
const bad = back.filter((b) => { const p = fresh.find((x) => x.article.id === b.id); return sha256(b.content) !== sha256(p.edited) || b.status !== 'queued' || b.source !== 'original' || b.adapted_from_id !== p.article.adapted_from_id })
if (back.length !== fresh.length || bad.length) throw new Error(`새 글 다시 읽기 어긋남 — 넣음 ${fresh.length} · 읽음 ${back.length} · 어긋남 ${bad.length}`)
const { data: inserted, error } = await db
  .from('csat_dcp_items')
  .insert(fresh.map((p) => ({ kind: 'article', ref_id: p.article.id, type: 'insert', item_role: 'practice', payload: p.payload, answer_key: { position: p.position, rationale_ko: String(p.r.rationale_ko).trim() }, paragraph_idx: L.LEDGER_INSERT_PARAGRAPH_IDX, v_level: BAND })))
  .select('id, ref_id')
if (error) throw new Error('csat_dcp_items: ' + error.message)
const planOf = new Map(fresh.map((p) => [p.article.id, p]))
const { error: be } = await db.from('bank_item').insert(
  inserted.map((x) => ({
    item_id: x.id,
    state: 'candidate',
    source_article_id: x.ref_id,
    maker_model: MODEL,
    maker_session: SESSION,
    maker_batch: arg('maker-batch') ?? path.basename(DIR),
    review_summary: { format: 'checkLedgerInsertItem', source: { basis: 'edited', parent_article_id: planOf.get(x.ref_id).article.adapted_from_id, parent_span_id: planOf.get(x.ref_id).r.ledger.span_id, changes: planOf.get(x.ref_id).r.changes.length } },
    run_id: RUN,
  })),
)
if (be) throw new Error('bank_item: ' + be.message)
console.log(`적재 — 새 글 ${fresh.length} · 문항 ${inserted.length} · 은행 후보 행 ${inserted.length}(run ${RUN}) · 관문용 목록 ${path.relative(process.cwd(), path.join(DIR, 'gate-spans.json'))}`)
