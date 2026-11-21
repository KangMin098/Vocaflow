// scripts/textbook/bank-order-drain.mjs
//
// **글의 순서 다섯 선지형(order_choice · 수능 36 · 37번) — 원장 구간에서 만든다.** 꼴은 ledger-line.ts 의 순서 절:
//   payload { passage(주어진 글 + (A)(B)(C)), intro, parts{A,B,C}, choices(고정 다섯), stem_ko } · answer_key { answer(1~5), rationale_ko }.
// 집필 세션이 정하는 것은 셋뿐이다 — 자를 자리(cuts) · 정답 번호(answer) · 해설(rationale_ko). 라벨 A·B·C 는 정답 번호에서 저절로 붙는다.
// 문장은 고치지 않는다(정답 차례로 이으면 원장 구간과 글자까지 같아야 한다 — 원장 길 K1 ①).
//
//   ① --export --spans <bank-ledger-select --types order_choice 의 목록> --dir <폴더> [--size 8] [--need 16]
//        → <폴더>/chunk-NN.json : 과제 { article_id, sentences[], deep, ledger, normalized_sha256, cuts: [], answer: 0, rationale_ko: '' }
//        집필 세션이 cuts · answer · rationale_ko 를 채워 chunk-NN.out.json 으로 저장한다(UTF-8 · BOM 없이 · 파일 쓰기 도구로).
//   ② --import --dir <폴더> --band <밴드> --bank-run <실행> --maker-model claude|codex --maker-session <세션> [--maker-batch <자리>] [--commit]
//        형식 관문(checkLedgerOrderItem) · 원장 대조를 지난 것만 csat_dcp_items(type order_choice · 문단 번호 902) + bank_item 후보 행으로 넣는다.
//        ⚠️ DB 의 type CHECK 와 bank_grade_item 에 order_choice 가 들어가기 전(마이그레이션 20261120200000)에는 --commit 이 거절된다.
// 재실행 안전: 내보내기는 읽기만 · 이미 청크에 나간 글은 건너뛴다. 적재는 이미 있는 (글, order_choice · 902)를 건너뛴다. 건너뛴 수를 찍는다.

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

import { arg, flag, readJson, selectIn, serviceDb, writeJson } from './_bank.mjs'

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

const GUIDE =
  '`sentences` 는 지문을 문장으로 가른 것이다(0부터 · 글의 차례). 이것을 **주어진 글 + 세 덩이**로 자른다: `cuts` 에 둘째 · 셋째 · 넷째 덩이가 시작하는 문장 번호 셋을 적는다(예 [2, 4, 6] = 0~1 주어진 글 · 2~3 · 4~5 · 6~끝). ' +
  '주어진 글은 1~3문장, 덩이는 1~5문장. **자르는 자리는 진짜 응집 단서가 걸리는 곳**이어야 한다 — 덩이의 첫 문장이 앞 덩이의 내용을 받는 지시어(this · these · such) · 대명사 · 정관사로 되받는 명사 · 연결어(however · in response · as a result · for example) · 시간 · 논리의 흐름(문제 → 대응 → 결과)으로 앞 덩이에만 이어지는 자리. ' +
  '어느 덩이를 앞뒤로 바꿔도 말이 되는 자리(독립된 예시 둘 · 나열)는 자르지 않는다 — 답이 둘로 읽힌다. 단서가 덩이 안쪽 깊이 숨어 첫 문장만 보고는 이을 수 없으면 너무 어렵다. ' +
  '`answer` 는 1~5 정답 번호다. 선지는 시험과 같이 고정이다: ① (A)-(C)-(B) ② (B)-(A)-(C) ③ (B)-(C)-(A) ④ (C)-(A)-(B) ⑤ (C)-(B)-(A). 고른 번호에 맞춰 라벨이 저절로 붙으므로(예 ④ → 글의 첫 덩이가 (C)), **오답 넷이 그럴듯해지는 번호**를 고른다 — 이웃 덩이를 하나만 바꾼 차례(첫 둘이나 끝 둘을 맞바꾼 것)가 오답 선지에 있으면 단서를 놓친 학습자가 거기로 간다. 한 청크 안에서 정답 번호가 한쪽으로 몰리지 않게 고루 쓴다. ' +
  '`rationale_ko` 는 한국어 2~4문장: 주어진 글 → 첫 덩이 → 둘째 → 셋째로 잇는 단서를 영어 그대로 따옴표로 인용하고, 가장 헷갈리는 오답 차례가 왜 끊기는지 한 번 말한다(라벨은 정답 번호에서 붙은 것을 쓴다). ' +
  '어떻게 잘라도 차례가 하나로 정해지지 않는 글은 결과에서 뺀다.'

if (flag('export')) {
  const spans = readJson(arg('spans')).filter((r) => r.type === 'order_choice' && r.order)
  const size = Number(arg('size') ?? 8)
  const need = Number(arg('need') ?? 16)
  const pending = new Set([...chunkFiles(), ...outFiles()].flatMap((f) => readJson(path.join(DIR, f)).map((t) => String(t.article_id))))
  const todo = spans.filter((r) => !pending.has(String(r.article_id))).slice(0, need)
  const start = Math.max(0, ...[...chunkFiles(), ...outFiles()].map((f) => Number(f.slice(6, 8)) + 1))
  const tasks = todo.map((r) => ({
    article_id: r.article_id,
    type: 'order_choice',
    stem_ko: L.ORDER_STEM_KO,
    choices: [...L.ORDER_CHOICES],
    guide: GUIDE,
    sentences: r.order.sentences,
    deep: r.deep,
    ledger: r.ledger,
    normalized_sha256: r.order.normalized_sha256,
    // ↓ 여기를 채운다
    cuts: [],
    answer: 0,
    rationale_ko: '',
  }))
  for (let i = 0; i < tasks.length; i += size) writeJson(path.join(DIR, `chunk-${String(start + i / size).padStart(2, '0')}.json`), tasks.slice(i, i + size))
  console.log(`순서 — 목록 ${spans.length} · 이미 나간 글 ${spans.length - spans.filter((r) => !pending.has(String(r.article_id))).length} · **쓸 몫 ${tasks.length}** → 청크 ${Math.ceil(tasks.length / size)}개  ${path.relative(process.cwd(), DIR)}`)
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
  const cuts = Array.isArray(r.cuts) ? r.cuts.map(Number) : []
  const payload = Array.isArray(r.sentences) ? L.buildOrderPayload(r.sentences, cuts, answer) : null
  const why = payload ? L.checkLedgerOrderItem({ payload, answer, rationale_ko: r.rationale_ko }) : ['자를 자리(cuts 셋 · 1 이상 · 오름차순 · 문장 수 안) 또는 정답(1~5)이 틀렸다']
  if (!r.article_id || !r.ledger?.span_id) why.push('글 id · 구간 출처가 없다')
  if (payload && L.sha256Hex(L.orderRestored(payload, { answer }) ?? '') !== r.normalized_sha256) why.push('정답 차례로 이은 글자가 원장 구간과 다르다(문장을 고쳤다)')
  if (seen.has(r.article_id)) why.push('한 글에 두 번 썼다')
  if (why.length) skipped.push([r.article_id, why.join(' / ')])
  else {
    seen.add(r.article_id)
    ok.push({ ...r, payload, answer })
  }
}
const db = await serviceDb()
const had = new Set((await selectIn(db, 'csat_dcp_items', 'id, ref_id, type, paragraph_idx', 'ref_id', ok.map((r) => r.article_id))).filter((x) => x.type === 'order_choice' && x.paragraph_idx === L.LEDGER_ORDER_PARAGRAPH_IDX).map((x) => x.ref_id))
const fresh = ok.filter((r) => !had.has(r.article_id))
console.log(`순서 · V${BAND} — 채운 것 ${rows.length} · 넣을 수 있는 것 ${ok.length} · **건너뛴 것 ${skipped.length}** · 이미 있음 ${ok.length - fresh.length} · **새로 넣을 것 ${fresh.length}**`)
for (const [who, m] of skipped) console.log(`    · ${String(who).slice(0, 8)}: ${m}`)
const byAnswer = [1, 2, 3, 4, 5].map((a) => fresh.filter((r) => r.answer === a).length)
console.log(`  정답 번호 분포 ${byAnswer.join(' · ')}`)
if (fresh.length >= 8 && Math.max(...byAnswer) / fresh.length > 0.4) {
  console.error('❌ 정답 번호가 한쪽으로 40% 넘게 쏠렸다 — 다른 번호를 골라 고르게 한 뒤 다시 돌린다')
  process.exit(1)
}
if (!flag('commit')) {
  console.log('--commit 을 붙이면 적재한다.')
  process.exit(0)
}
const { data: inserted, error } = await db
  .from('csat_dcp_items')
  .insert(fresh.map((r) => ({ kind: 'article', ref_id: r.article_id, type: 'order_choice', item_role: 'practice', payload: r.payload, answer_key: { answer: r.answer, rationale_ko: String(r.rationale_ko).trim() }, paragraph_idx: L.LEDGER_ORDER_PARAGRAPH_IDX, v_level: BAND })))
  .select('id, ref_id')
if (error) throw new Error('csat_dcp_items: ' + error.message + (/type_check/.test(error.message) ? ' — order_choice 마이그레이션이 아직 적용되지 않았다' : ''))
const ledgerOf = new Map(fresh.map((r) => [r.article_id, r.ledger]))
const { error: be } = await db.from('bank_item').insert(
  inserted.map((r) => ({
    item_id: r.id,
    state: 'candidate',
    source_article_id: r.ref_id,
    maker_model: MODEL,
    maker_session: SESSION,
    maker_batch: arg('maker-batch') ?? path.basename(DIR),
    review_summary: { format: 'checkLedgerOrderItem', source: { basis: 'ledger', ...ledgerOf.get(r.ref_id) } },
    run_id: RUN,
  })),
)
if (be) throw new Error('bank_item: ' + be.message)
console.log(`적재 ${inserted.length}건 · 은행 후보 행 ${inserted.length}건(run ${RUN})`)
