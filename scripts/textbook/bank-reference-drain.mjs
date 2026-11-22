// scripts/textbook/bank-reference-drain.mjs
//
// **장문 지칭(long_reference · 수능 43~45 의 44번 · 학평 단일 지문 지칭) 문항 — 원장 구간에서 만든다.** 어휘(bank-vocab-drain)와 같은 꼴의 드레인.
// 문항의 꼴은 기존 DCP long_reference 그대로(개발 DB 실측 2026-11-20): payload { passage, choices[5], stem_ko } · answer_key { answer, rationale_ko }.
//   원장 길은 payload.referents[{ label, expression }] 와 answer_key.referents(가리키는 사람 다섯)를 더 싣는다 — 화면 · 채점은 읽지 않는다.
// 지문 = 구간의 글자 그대로(고치지 않는다). 집필 세션이 가리키는 말 다섯 (a)~(e) 를 고른다 — 넷은 같은 사람, 하나만 다른 사람. 정답 = 그 자리.
// 채점(grade_dcp_item · bank_grade_item)은 long_reference 를 {choice} = answer_key.answer 로 이미 받는다.
//
//   ① --export --spans <bank-ledger-select 의 목록(--types long_reference)> --dir <폴더> [--size 8] [--need 16]
//        → <폴더>/chunk-NN.json : 과제 { article_id, passage, deep, ledger, passage_sha256, marks: [], answer: 0, rationale_ko: '' }
//        집필 세션이 marks(다섯 = { phrase, expression, referent } · 지문 차례) · answer(1~5) · rationale_ko 를 채워 chunk-NN.out.json 으로.
//   ② --import --dir <폴더> --band <밴드> --bank-run <실행> --maker-model claude|codex --maker-session <세션> [--maker-batch <자리>] [--commit]
//        형식 관문(checkLedgerReferenceItem)과 지문 = 원장 구간(해시) 을 지난 것만 csat_dcp_items(type long_reference · 문단 번호 902) + bank_item 후보 행.
// 재실행 안전: 내보내기는 읽기만 · 이미 청크에 나간 글은 건너뛴다. 적재는 이미 있는 (글, long_reference, 902)을 건너뛴다. 건너뛴 수를 찍는다.

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

import { arg, flag, readJson, selectIn, serviceDb, writeJson } from './_bank.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const L = await import(pathToFileURL(path.join(ROOT, 'packages/library-pipeline/src/textbook/ledger-line.ts')).href)
// --as-type refer(2026-11-22): 짧은 지칭(학평 단일 지문 · R1-D1) — 같은 꼴 · 같은 관문으로 DB 유형만 refer 로 싣는다(20261121230000_bank_refer).
//   구간은 bank-ledger-select --types long_reference 로 고른 이야기 구간을 그대로 쓴다(--words 로 단일 지문 창).
const TYPE = arg('as-type') === 'refer' ? 'refer' : 'long_reference'

const dir = arg('dir')
if (!dir || (!flag('export') && !flag('import'))) {
  console.error('--export 또는 --import 와 --dir <폴더> 가 필요하다')
  process.exit(2)
}
const DIR = path.resolve(dir)
const chunkFiles = () => (fs.existsSync(DIR) ? fs.readdirSync(DIR).filter((f) => /^chunk-\d+\.json$/.test(f)).sort() : [])
const outFiles = () => (fs.existsSync(DIR) ? fs.readdirSync(DIR).filter((f) => /^chunk-\d+\.out\.json$/.test(f)).sort() : [])

if (flag('export')) {
  const spans = readJson(arg('spans')).filter((r) => r.type === 'long_reference' && typeof r.passage === 'string')
  const size = Number(arg('size') ?? 8)
  const need = Number(arg('need') ?? 16)
  const pending = new Set([...chunkFiles(), ...outFiles()].flatMap((f) => readJson(path.join(DIR, f)).map((t) => String(t.article_id))))
  const todo = spans.filter((r) => !pending.has(String(r.article_id))).slice(0, need)
  const start = Math.max(0, ...[...chunkFiles(), ...outFiles()].map((f) => Number(f.slice(6, 8)) + 1))
  const tasks = todo.map((r) => ({
    article_id: r.article_id,
    type: TYPE,
    stem_ko: L.LEDGER_REFERENCE_STEM,
    guide:
      '`passage` 는 원장 구간의 글자 그대로다 — **고치지 않는다.** 등장인물이 둘 이상인 이야기에서, 사람을 가리키는 말(대명사 · 명사구) 다섯을 고른다. ' +
      '`marks` 에 { phrase, expression, referent } 다섯을 지문 차례대로 적는다: phrase = 지문에서 **글자 그대로** 따온 2~12낱말 구절(지문 전체에 정확히 한 번 · 줄바꿈 없음) · ' +
      'expression = 그 구절 안의 가리키는 말(구절 안에 낱말로 정확히 한 번 · 예 he · her · the boy · his friend) · referent = 가리키는 사람(지문의 이름 그대로). ' +
      '다섯 가운데 **넷은 같은 사람, 하나만 다른 사람**이다. `answer` = 그 다른 자리(1~5). 앞뒤 문맥으로만 가릴 수 있어야 한다(이름이 구절 안에 바로 붙은 자리는 피한다). ' +
      '`rationale_ko` 는 한국어 2~4문장: 정답 자리가 누구인지와 근거(지문 영어를 따옴표로 그대로 인용) · 나머지 넷이 누구를 받는지.',
    passage: r.passage,
    deep: r.deep,
    ledger: r.ledger,
    passage_sha256: L.sha256Hex(r.passage),
    // ↓ 여기를 채운다
    marks: [],
    answer: 0,
    rationale_ko: '',
  }))
  for (let i = 0; i < tasks.length; i += size) writeJson(path.join(DIR, `chunk-${String(start + i / size).padStart(2, '0')}.json`), tasks.slice(i, i + size))
  console.log(`장문 지칭 — 목록 ${spans.length} · 이미 나감 ${spans.length - spans.filter((r) => !pending.has(String(r.article_id))).length} · **쓸 몫 ${tasks.length}** → 청크 ${Math.ceil(tasks.length / size)}개  ${path.relative(process.cwd(), DIR)}`)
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
const rows = outFiles().flatMap((f) => readJson(path.join(DIR, f)).map((r) => ({ ...r, __file: f })))
const ok = []
const skipped = []
const seen = new Set()
for (const r of rows) {
  const answer = Number(r.answer)
  const marks = Array.isArray(r.marks) ? r.marks.map((m) => ({ phrase: String(m?.phrase ?? ''), expression: String(m?.expression ?? '').trim(), referent: String(m?.referent ?? '').trim() })) : []
  const why = L.checkLedgerReferenceItem({ passage: r.passage, marks, answer, rationale_ko: r.rationale_ko })
  if (!r.article_id || !r.ledger?.span_id) why.push('글 id · 구간 출처가 없다')
  // 지문 = 원장 구간 글자 그대로(그대로 싣는 유형 — ledgerSourceEligible 과 같은 대조)
  const sha = typeof r.passage === 'string' ? L.sha256Hex(r.passage) : ''
  if (sha !== r.passage_sha256 || sha !== r.ledger?.span_content_sha256) why.push('지문이 원장 구간과 다르다(지문을 고쳤다)')
  if (seen.has(r.article_id)) why.push('한 글에 두 번 썼다')
  if (why.length) skipped.push([r.article_id, why.join(' / ')])
  else {
    seen.add(r.article_id)
    ok.push({ ...r, answer, marks, payload: L.buildReferencePayload(r.passage, marks) })
  }
}
const db = await serviceDb()
const had = new Set((await selectIn(db, 'csat_dcp_items', 'id, ref_id, type, paragraph_idx', 'ref_id', ok.map((r) => r.article_id))).filter((x) => x.type === TYPE && x.paragraph_idx === L.LEDGER_REFERENCE_PARAGRAPH_IDX).map((x) => x.ref_id))
const fresh = ok.filter((r) => !had.has(r.article_id))
console.log(`장문 지칭 · V${BAND} — 채운 것 ${rows.length} · 넣을 수 있는 것 ${ok.length} · **건너뛴 것 ${skipped.length}** · 이미 있음 ${ok.length - fresh.length} · **새로 넣을 것 ${fresh.length}**`)
for (const [who, m] of skipped) console.log(`    · ${String(who).slice(0, 8)}: ${m}`)
const byPos = [1, 2, 3, 4, 5].map((p) => fresh.filter((r) => r.answer === p).length)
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
  .insert(
    fresh.map((r) => ({
      kind: 'article',
      ref_id: r.article_id,
      type: TYPE,
      item_role: 'practice',
      payload: r.payload,
      answer_key: { answer: r.answer, rationale_ko: String(r.rationale_ko).trim(), referents: r.marks.map((m) => m.referent) },
      paragraph_idx: L.LEDGER_REFERENCE_PARAGRAPH_IDX,
      v_level: BAND,
    })),
  )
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
    review_summary: { format: 'checkLedgerReferenceItem', source: { basis: 'ledger', ...ledgerOf.get(r.ref_id) } },
    run_id: RUN,
  })),
)
if (be) throw new Error('bank_item: ' + be.message)
console.log(`적재 ${inserted.length}건 · 은행 후보 행 ${inserted.length}건(run ${RUN})`)
