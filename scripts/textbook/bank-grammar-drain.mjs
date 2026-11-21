// scripts/textbook/bank-grammar-drain.mjs
//
// **어법(grammar_choice · 수능 29번 5밑줄 · S2-D3) — bank-vocab-drain 과 같은 길(2026-11-21).** 정답 자리의 낱말을 어법상 틀린 꼴로 바꾸고, original 로 되돌리면 원장 구간이 되살아난다.
// answer_key 에 rule(수 일치 · 시제 · 태 · 관계사 · 준동사 · 병렬 · 대명사 · 형용사/부사)을 더 싣는다. 문단 번호 기본 902. 구간 목록은 bank-ledger-select --types vocab_choice 로 고른 것(문장 가르기 같은 꼴). 아래 어휘 설명은 그대로 읽되 유형만 grammar_choice 다.
//
// **어휘(vocab_choice · 수능 30번) 문항 — 원장 구간에서 만든다(S47).** 선지형 드레인과 꼴이 달라 문장 넣기(bank-insert-drain)처럼 따로 둔다.
// 문항의 꼴은 기존 DCP vocab_choice 그대로: payload { sentences[], underlines[{ word, label, sentenceIdx }] } · answer_key { position, original, rationale_ko }.
// 화면(DcpItems 의 밑줄 고르기)과 채점(gradeUnderlineChoice — position)은 이미 있다.
// 구간의 문장에서 밑줄 다섯 자리를 고르고, 그 가운데 하나(정답 자리)의 낱말을 문맥에 어색한 낱말로 바꾼다. **어느 낱말 · 무엇으로 바꿀지 · 해설은 집필 세션이 정한다.**
// 정답 자리의 낱말을 original 로 되돌리면 구간 글자가 되살아나야 한다(원장 길 K1 ① — ledger-line.ts vocabRestored · ledgerSourceEligible).
//
//   ① --export --spans <bank-ledger-select 의 목록(--types vocab_choice)> --dir <폴더> [--size 8] [--need 16]
//        → <폴더>/chunk-NN.json : 과제 { article_id, sentences[], deep, ledger, normalized_sha256, marks: [], position: 0, replaced: '', rationale_ko: '' }
//        집필 세션이 marks(밑줄 다섯 = { sentenceIdx, word } · 원래 낱말 · 지문 차례) · position(1~5) · replaced(바꿔 넣을 낱말) · rationale_ko 를 채워 chunk-NN.out.json 으로.
//   ② --import --dir <폴더> --band <밴드> --bank-run <실행> --maker-model claude|codex --maker-session <세션> [--maker-batch <자리>] [--paragraph-idx <n>(기본 901)] [--commit]
//        형식 관문(checkLedgerVocabItem)과 되살림(원장 구간과 글자가 같음)을 지난 것만 csat_dcp_items(type vocab_choice · 문단 번호 901) + bank_item 후보 행.
// 재실행 안전: 내보내기는 읽기만 · 이미 청크에 나간 글은 건너뛴다. 적재는 이미 있는 (글, vocab_choice, 901)을 건너뛴다. 건너뛴 수를 찍는다.

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

import { arg, flag, readJson, selectIn, serviceDb, writeJson } from './_bank.mjs'
import { VOCAB_RULE_KO } from './choice-rule.mjs'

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
const sentencesOf = (text) => L.ledgerParagraphs(text).flatMap((p) => L.ledgerSentences(p.text, p.n).map((s) => p.text.slice(s.start, s.end)))

if (flag('export')) {
  const spans = readJson(arg('spans')).filter((r) => r.type === 'vocab_choice' && typeof r.passage === 'string')
  const size = Number(arg('size') ?? 8)
  const need = Number(arg('need') ?? 16)
  const pending = new Set([...chunkFiles(), ...outFiles()].flatMap((f) => readJson(path.join(DIR, f)).map((t) => String(t.article_id))))
  const todo = []
  let unsplit = 0
  for (const r of spans) {
    if (pending.has(String(r.article_id))) continue
    const sentences = sentencesOf(r.passage)
    if (sentences.join(' ') !== L.insertNormalized(r.passage)) { unsplit++; continue }
    todo.push({ r, sentences })
    if (todo.length >= need) break
  }
  const start = Math.max(0, ...[...chunkFiles(), ...outFiles()].map((f) => Number(f.slice(6, 8)) + 1))
  const tasks = todo.map(({ r, sentences }) => ({
    article_id: r.article_id,
    type: 'grammar_choice',
    stem_ko: '다음 글의 밑줄 친 부분 중, 어법상 틀린 것은?',
    guide:
      '`sentences` 는 지문을 문장으로 가른 것이다(0부터). 밑줄을 그을 낱말 다섯을 고른다 — `marks` 에 { sentenceIdx, word }(word 는 그 문장에 **글자 그대로 한 번만** 나오는 낱말 하나 · 지문 차례대로 · 다섯이 서로 다른 자리)를 적는다. ' +
      '정답 자리 `position`(1~5)의 낱말을 문맥에 어색한 낱말 `replaced` 로 바꾼다(반의어나 뜻이 어긋나는 낱말 · 품사와 꼴은 그대로 맞춘다 · 그 문장에서 원래 낱말만 바뀐다). ' +
      '밑줄은 글의 논리가 걸린 내용어(동사 · 형용사 · 명사 · 부사)에 긋는다 — 앞뒤 문맥으로 쓰임을 판단할 수 있어야 한다. 나머지 넷은 원래 낱말 그대로이고 문맥에 맞아야 한다(어색해 보이는 원래 낱말은 고르지 않는다). ' +
      '`rationale_ko` 는 한국어 2~4문장: 정답 자리가 왜 어색한지(앞뒤의 영어를 따옴표로 그대로 인용) · 원래 들어갈 말 · 나머지가 왜 맞는지. ' +
      VOCAB_RULE_KO,
    sentences,
    deep: r.deep,
    ledger: r.ledger,
    normalized_sha256: L.sha256Hex(L.insertNormalized(r.passage)),
    // ↓ 여기를 채운다
    marks: [],
    position: 0,
    replaced: '',
    rule: '',
    rationale_ko: '',
  }))
  for (let i = 0; i < tasks.length; i += size) writeJson(path.join(DIR, `chunk-${String(start + i / size).padStart(2, '0')}.json`), tasks.slice(i, i + size))
  console.log(`어휘 — 목록 ${spans.length} · 문장 가르기 실패 ${unsplit} · **쓸 몫 ${tasks.length}** → 청크 ${Math.ceil(tasks.length / size)}개  ${path.relative(process.cwd(), DIR)}`)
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
// --paragraph-idx <n>(기본 901): 같은 글을 고쳐 쓴 판을 옛 문항을 지우지 않고 다른 문단 번호로 넣는다(item-drain-import.mjs 와 같음 · 2026-11-21).
const PIDX = arg('paragraph-idx') == null ? 902 : Number(arg('paragraph-idx'))
if (!Number.isInteger(PIDX) || PIDX < 0) { console.error('--paragraph-idx 는 0 이상 정수'); process.exit(2) }
const rows = outFiles().flatMap((f) => readJson(path.join(DIR, f)).map((r) => ({ ...r, __file: f })))
const ok = []
const skipped = []
const seen = new Set()
for (const r of rows) {
  const position = Number(r.position)
  const marks = Array.isArray(r.marks) ? r.marks.map((m) => ({ sentenceIdx: Number(m?.sentenceIdx), word: String(m?.word ?? '') })) : []
  const original = marks[position - 1]?.word ?? ''
  const payload = Array.isArray(r.sentences) && marks.length === 5 && Number.isInteger(position) ? L.buildVocabPayload(r.sentences, marks, position, String(r.replaced ?? '')) : null
  const why = payload ? L.checkLedgerVocabItem({ payload, position, original, rationale_ko: r.rationale_ko }) : ['밑줄 다섯(marks) · 정답 자리가 없다']
  // 원래 낱말 다섯이 원래 문장에 한 번씩 있어야 한다(바꾸기 전)
  marks.forEach((m, i) => { if (L.wordCount(String(r.sentences?.[m.sentenceIdx] ?? ''), m.word) !== 1) why.push(`${'①②③④⑤'[i]} 의 원래 낱말이 그 문장에 한 번만 있지 않다`) })
  if (!String(r.rule ?? '').trim()) why.push('rule(어법 항목)이 없다')
  if (!r.article_id || !r.ledger?.span_id) why.push('글 id · 구간 출처가 없다')
  if (payload && L.sha256Hex(L.vocabRestored(payload, { position, original }) ?? '') !== r.normalized_sha256) why.push('되살린 글자가 원장 구간과 다르다(문장을 고쳤다)')
  if (seen.has(r.article_id)) why.push('한 글에 두 번 썼다')
  if (why.length) skipped.push([r.article_id, why.join(' / ')])
  else {
    seen.add(r.article_id)
    ok.push({ ...r, payload, position, original })
  }
}
const db = await serviceDb()
const had = new Set((await selectIn(db, 'csat_dcp_items', 'id, ref_id, type, paragraph_idx', 'ref_id', ok.map((r) => r.article_id))).filter((x) => x.type === 'grammar_choice' && x.paragraph_idx === PIDX).map((x) => x.ref_id))
const fresh = ok.filter((r) => !had.has(r.article_id))
console.log(`어법 · V${BAND} — 채운 것 ${rows.length} · 넣을 수 있는 것 ${ok.length} · **건너뛴 것 ${skipped.length}** · 이미 있음 ${ok.length - fresh.length} · **새로 넣을 것 ${fresh.length}**`)
for (const [who, m] of skipped) console.log(`    · ${String(who).slice(0, 8)}: ${m}`)
const byPos = [1, 2, 3, 4, 5].map((p) => fresh.filter((r) => r.position === p).length)
console.log(`  정답 자리 분포 ${byPos.join(' · ')}`)
if (fresh.length >= 8 && Math.max(...byPos) / fresh.length > 0.4) {
  console.error('❌ 정답 자리가 한쪽으로 40% 넘게 쏠렸다 — 다른 자리를 골라 고르게 한 뒤 다시 돌린다')
  process.exit(1)
}
if (!flag('commit')) {
  console.log('--commit 을 붙이면 적재한다.')
  process.exit(0)
}
const { data: inserted, error } = await db
  .from('csat_dcp_items')
  .insert(fresh.map((r) => ({ kind: 'article', ref_id: r.article_id, type: 'grammar_choice', item_role: 'practice', payload: r.payload, answer_key: { position: r.position, original: r.original, rule: String(r.rule ?? ''), rationale_ko: String(r.rationale_ko).trim() }, paragraph_idx: PIDX, v_level: BAND })))
  .select('id, ref_id')
if (error) throw new Error('csat_dcp_items: ' + error.message)
const ledgerOf = new Map(fresh.map((r) => [r.article_id, r.ledger]))
const { error: be } = await db.from('bank_item').insert(
  inserted.map((r) => ({
    item_id: r.id,
    state: 'candidate',
    source_article_id: r.ref_id,
    maker_model: MODEL,
    maker_session: SESSION,
    maker_batch: arg('maker-batch') ?? path.basename(DIR),
    review_summary: { format: 'checkLedgerVocabItem', source: { basis: 'ledger', ...ledgerOf.get(r.ref_id) } },
    run_id: RUN,
  })),
)
if (be) throw new Error('bank_item: ' + be.message)
console.log(`적재 ${inserted.length}건 · 은행 후보 행 ${inserted.length}건(run ${RUN})`)
