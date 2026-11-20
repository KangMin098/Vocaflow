// scripts/textbook/bank-insert-drain.mjs
//
// **문장 넣기(insert) 문항 — 원장 구간에서 만든다(S33).** 선지형 드레인(item-drain-*)과 꼴이 달라 따로 둔다.
// 문항의 꼴은 기존 DCP insert 그대로: payload { remaining, insert_sentence, gap_count } · answer_key { position, rationale_ko }.
// 구간에서 문장 하나를 빼 「주어진 문장」 으로 삼는다. **어느 문장을 뺄지와 해설은 집필 세션이 정한다**
// (원장의 삽입 후보 · 지칭 사슬 · 순서 단서를 재료로 준다 — 재료일 뿐 통과 근거가 아니다).
// 정답 자리는 1~5 만(은행의 가림 답 칸이 1~5 · 첫 문장은 빼지 않는다). 넣을 자리가 하나뿐인지는 검수의 가림 풀이가 본다.
//
//   ① --export --spans <bank-ledger-select 의 목록(--types insert)> --dir <폴더> [--size 8] [--need 16]
//        → <폴더>/chunk-NN.json : 과제 { article_id, sentences[], candidates[], deep, ledger, position: 0, rationale_ko: '' }
//        집필 세션이 position(뺄 문장의 번호 = 정답 자리 · 1~5)과 rationale_ko 를 채워 chunk-NN.out.json 으로 저장한다.
//   ② --import --dir <폴더> --band <밴드> --bank-run <실행> --maker-model claude|codex --maker-session <세션> [--maker-batch <자리>] [--commit]
//        형식 관문(checkLedgerInsertItem)을 지난 것만 csat_dcp_items(type insert) + bank_item 후보 행(구간 출처 포함)으로 넣는다.
// 재실행 안전: 내보내기는 읽기만 · 이미 청크에 나간 글과 이미 insert 문항이 있는 글은 건너뛴다. 적재는 이미 있는 (글, insert)를 건너뛴다. 건너뛴 수를 찍는다.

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

if (flag('export')) {
  const spans = readJson(arg('spans')).filter((r) => r.type === 'insert' && r.insert)
  const size = Number(arg('size') ?? 8)
  const need = Number(arg('need') ?? 16)
  const pending = new Set([...chunkFiles(), ...outFiles()].flatMap((f) => readJson(path.join(DIR, f)).map((t) => String(t.article_id))))
  const todo = spans.filter((r) => !pending.has(String(r.article_id))).slice(0, need)
  const start = Math.max(0, ...[...chunkFiles(), ...outFiles()].map((f) => Number(f.slice(6, 8)) + 1))
  const tasks = todo.map((r) => ({
    article_id: r.article_id,
    type: 'insert',
    stem_ko: '글의 흐름으로 보아, 주어진 문장이 들어가기에 가장 적절한 곳은?',
    guide:
      '`sentences` 는 지문을 문장으로 가른 것이다(0부터). 이 가운데 **하나를 빼서 「주어진 문장」 으로 삼는다** — `position` 에 그 문장의 번호를 적는다(1~5 만 · 0번과 6번 이후는 안 된다). ' +
      '뺀 자리가 곧 정답 자리다. **넣을 자리가 하나뿐인 문장**을 고른다: 앞 문장의 내용을 받는 지시어 · 대명사 · 연결어가 있거나, 빼면 앞뒤 사이에 뚜렷한 틈(지칭이 끊김 · 대조의 한쪽이 사라짐)이 생기는 문장. ' +
      '다른 자리에 넣어도 말이 되는 문장(일반 진술 · 독립된 예시)은 고르지 않는다. `candidates` 는 앞서 글을 읽은 쪽이 꼽은 후보다 — 직접 확인하고, 더 나은 문장이 있으면 그것을 쓴다. ' +
      '`rationale_ko` 는 한국어 2~4문장이고 **이 틀을 지킨다(S64)**: 「주어진 문장의 \"X\"는 ⓝ 앞 문장의 \"Y\"를 받는다. ⓝ 뒤 문장의 \"Z\"는 주어진 문장의 \"W\"를 받는다. 다른 자리는 …」 — X · W 는 반드시 주어진 문장(insert_sentence)의 낱말, Y 는 앞 문장, Z 는 뒤 문장의 낱말이다(영어를 따옴표로 그대로). 남은 지문의 문장을 「주어진 문장」 이라 부르지 않는다. ' +
      '어느 문장을 빼도 자리가 하나로 정해지지 않으면 그 과제를 결과에서 뺀다.',
    sentences: r.insert.sentences,
    candidates: r.insert.candidates,
    deep: r.deep,
    ledger: r.ledger,
    normalized_sha256: r.insert.normalized_sha256,
    // ↓ 여기를 채운다
    position: 0,
    rationale_ko: '',
  }))
  for (let i = 0; i < tasks.length; i += size) writeJson(path.join(DIR, `chunk-${String(start + i / size).padStart(2, '0')}.json`), tasks.slice(i, i + size))
  console.log(`문장 넣기 — 목록 ${spans.length} · 이미 나간 글 ${spans.length - spans.filter((r) => !pending.has(String(r.article_id))).length} · **쓸 몫 ${tasks.length}** → 청크 ${Math.ceil(tasks.length / size)}개  ${path.relative(process.cwd(), DIR)}`)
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
  const position = Number(r.position)
  const payload = Array.isArray(r.sentences) && Number.isInteger(position) ? L.buildInsertPayload(r.sentences, position) : null
  const why = L.checkLedgerInsertItem({ payload, position, rationale_ko: r.rationale_ko })
  if (!r.article_id || !r.ledger?.span_id) why.push('글 id · 구간 출처가 없다')
  if (payload && L.sha256Hex(L.insertPassage(payload, position) ?? '') !== r.normalized_sha256) why.push('문장을 다시 이은 글자가 원장 구간과 다르다(문장을 고쳤다)')
  if (seen.has(r.article_id)) why.push('한 글에 두 번 썼다')
  if (why.length) skipped.push([r.article_id, why.join(' / ')])
  else {
    seen.add(r.article_id)
    ok.push({ ...r, payload, position })
  }
}
const db = await serviceDb()
// 옛 결정론 insert 문항(문단 번호 0…)은 그대로 두고, 원장 길의 문항은 문단 번호 LEDGER_INSERT_PARAGRAPH_IDX 로 넣는다(유일 키 kind · ref_id · type · paragraph_idx).
const had = new Set((await selectIn(db, 'csat_dcp_items', 'id, ref_id, type, paragraph_idx', 'ref_id', ok.map((r) => r.article_id))).filter((x) => x.type === 'insert' && x.paragraph_idx === L.LEDGER_INSERT_PARAGRAPH_IDX).map((x) => x.ref_id))
const fresh = ok.filter((r) => !had.has(r.article_id))
console.log(`문장 넣기 · V${BAND} — 채운 것 ${rows.length} · 넣을 수 있는 것 ${ok.length} · **건너뛴 것 ${skipped.length}** · 이미 있음 ${ok.length - fresh.length} · **새로 넣을 것 ${fresh.length}**`)
for (const [who, m] of skipped) console.log(`    · ${String(who).slice(0, 8)}: ${m}`)
const byPos = [1, 2, 3, 4, 5].map((p) => fresh.filter((r) => r.position === p).length)
console.log(`  정답 자리 분포 ${byPos.join(' · ')}`)
if (fresh.length >= 8 && Math.max(...byPos) / fresh.length > 0.4) {
  console.error('❌ 정답 자리가 한쪽으로 40% 넘게 쏠렸다 — 다른 문장을 골라 고르게 한 뒤 다시 돌린다')
  process.exit(1)
}
if (!flag('commit')) {
  console.log('--commit 을 붙이면 적재한다.')
  process.exit(0)
}
const { data: inserted, error } = await db
  .from('csat_dcp_items')
  .insert(fresh.map((r) => ({ kind: 'article', ref_id: r.article_id, type: 'insert', item_role: 'practice', payload: r.payload, answer_key: { position: r.position, rationale_ko: String(r.rationale_ko).trim() }, paragraph_idx: L.LEDGER_INSERT_PARAGRAPH_IDX, v_level: BAND })))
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
    review_summary: { format: 'checkLedgerInsertItem', source: { basis: 'ledger', ...ledgerOf.get(r.ref_id) } },
    run_id: RUN,
  })),
)
if (be) throw new Error('bank_item: ' + be.message)
console.log(`적재 ${inserted.length}건 · 은행 후보 행 ${inserted.length}건(run ${RUN})`)
