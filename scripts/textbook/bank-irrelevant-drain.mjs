// scripts/textbook/bank-irrelevant-drain.mjs
//
// **무관한 문장(irrelevant · 수능 35번) 문항 — 원장 구간에서 만든다.** 문장 넣기(bank-insert-drain.mjs)와 같은 꼴의 드레인이다.
// 문항의 꼴은 기존 DCP irrelevant 그대로: payload { intro, sentences[5] } · answer_key { position, rationale_ko }.
// 구간의 앞 문장들 = intro, 마지막 네 문장 + **집필 세션이 쓴 문장 하나** = ① ~ ⑤. 끼운 문장의 자리(1~5)가 정답이다.
// 끼운 문장을 빼면 구간의 글자(문단 나눔만 편 것)가 그대로 되살아나야 한다(K1 ① · 원장 해시로 확인). 무관한 문장이 하나뿐인지는 검수의 가림 풀이가 본다.
//
//   ① --export --spans <bank-ledger-select 의 목록(--types irrelevant)> --dir <폴더> [--size 8] [--need 16]
//        → <폴더>/chunk-NN.json : 과제 { article_id, intro_sentences[], numbered[], deep, ledger, position: 0, added_sentence: '', rationale_ko: '' }
//        집필 세션이 position(끼울 자리 1~5) · added_sentence(끼울 영어 문장) · rationale_ko 를 채워 chunk-NN.out.json 으로 저장한다.
//   ② --import --dir <폴더> --band <밴드> --bank-run <실행> --maker-model claude|codex --maker-session <세션> [--maker-batch <자리>] [--commit]
//        형식 관문(checkLedgerIrrelevantItem)과 되살림 대조를 지난 것만 csat_dcp_items(type irrelevant · 문단 번호 902) + bank_item 후보 행으로 넣는다.
// 재실행 안전: 내보내기는 읽기만 · 이미 청크에 나간 글은 건너뛴다. 적재는 이미 있는 (글, irrelevant, 902)를 건너뛴다. 건너뛴 수를 찍는다.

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
  '`intro_sentences` 는 지문의 도입(번호 없음), `numbered` 는 그 뒤의 네 문장이다(차례 그대로 · 고치지 않는다). ' +
  '**영어 문장 하나를 새로 써서(`added_sentence`) 네 문장 사이 또는 앞뒤의 한 자리에 끼운다** — `position` 은 끼운 문장이 ①~⑤ 가운데 몇 번째인지(1~5)다. 그 자리가 곧 정답이다. ' +
  '끼울 문장은 **글의 핵심 낱말(주제어 · 바로 앞 문장의 낱말)을 그대로 이어받아 언뜻 같은 화제처럼 들리지만, 말하는 요점이 글의 흐름에서 벗어나야 한다** ' +
  '(같은 대상의 다른 측면 · 곁가지 사실 · 반대 방향의 일반론 등). 기출에서 무관한 문장은 바로 앞 문장의 낱말을 83% 이어받는다 — 낱말이 끊기는 엉뚱한 문장은 너무 쉬워 쓰지 않는다. ' +
  '**같은 화제 안에서 초점 · 방향만 어긋나게 쓴다** — 화제를 통째로 바꾸는 문장(다른 대상 · 다른 분야로 넘어감)은 너무 쉬워 검수에서 고침(revise)이 된다. ' +
  '**무관한 문장은 정확히 하나여야 한다**: 끼운 문장을 빼면 앞뒤가 매끄럽게 이어지고, 원래 네 문장 가운데 어느 것도 빼서 흐름이 나아지지 않아야 한다(원래 문장 중 곁가지로 읽히는 것이 있으면 그 과제는 결과에서 뺀다). ' +
  '끼운 문장은 8~40낱말 · 지문과 같은 문체 · 수준(고3 · 수능), 사실이 틀리지 않게, 지시어(this · these)가 앞 문장과 문법상 어긋나지 않게 쓴다. 정답 자리는 과제마다 고르게 흩는다(한 자리로 40% 넘게 쏠리면 적재가 멈춘다). ' +
  '`rationale_ko` 는 한국어 2~4문장: 글의 흐름(영어를 따옴표로 그대로 인용)이 무엇인지, 끼운 문장이 어떤 낱말을 이어받으면서도 왜 그 흐름에서 벗어나는지, 빼면 앞뒤가 어떻게 이어지는지.'

if (flag('export')) {
  const spans = readJson(arg('spans')).filter((r) => r.type === 'irrelevant' && r.irrelevant)
  const size = Number(arg('size') ?? 8)
  const need = Number(arg('need') ?? 16)
  const pending = new Set([...chunkFiles(), ...outFiles()].flatMap((f) => readJson(path.join(DIR, f)).map((t) => String(t.article_id))))
  const todo = spans.filter((r) => !pending.has(String(r.article_id))).slice(0, need)
  const start = Math.max(0, ...[...chunkFiles(), ...outFiles()].map((f) => Number(f.slice(6, 8)) + 1))
  const tasks = todo.map((r) => {
    const ss = r.irrelevant.sentences
    const cut = ss.length - 4
    return {
      article_id: r.article_id,
      type: 'irrelevant',
      stem_ko: '다음 글에서 전체 흐름과 관계 없는 문장은?',
      guide: GUIDE,
      sentences: ss,
      intro_sentences: ss.slice(0, cut),
      numbered: ss.slice(cut),
      deep: r.deep,
      ledger: r.ledger,
      normalized_sha256: r.irrelevant.normalized_sha256,
      // ↓ 여기를 채운다
      position: 0,
      added_sentence: '',
      rationale_ko: '',
    }
  })
  for (let i = 0; i < tasks.length; i += size) writeJson(path.join(DIR, `chunk-${String(start + i / size).padStart(2, '0')}.json`), tasks.slice(i, i + size))
  console.log(`무관한 문장 — 목록 ${spans.length} · 이미 나간 글 ${spans.length - spans.filter((r) => !pending.has(String(r.article_id))).length} · **쓸 몫 ${tasks.length}** → 청크 ${Math.ceil(tasks.length / size)}개  ${path.relative(process.cwd(), DIR)}`)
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
  const added = typeof r.added_sentence === 'string' ? r.added_sentence : ''
  const payload = Array.isArray(r.sentences) && Number.isInteger(position) && added.trim() ? L.buildIrrelevantPayload(r.sentences, position, added) : null
  const why = payload ? L.checkLedgerIrrelevantItem({ payload, position, rationale_ko: r.rationale_ko }) : ['끼운 문장(added_sentence) · 자리(position)가 없다']
  if (!r.article_id || !r.ledger?.span_id) why.push('글 id · 구간 출처가 없다')
  if (!Array.isArray(r.sentences) || r.sentences.length < L.LEDGER_IRRELEVANT_SENTENCES.min || r.sentences.length > L.LEDGER_IRRELEVANT_SENTENCES.max) why.push('구간 문장 수가 5~8 이 아니다')
  if (payload && L.sha256Hex(L.irrelevantRestored(payload, { position }) ?? '') !== r.normalized_sha256) why.push('끼운 문장을 뺀 글자가 원장 구간과 다르다(문장을 고쳤다)')
  if (seen.has(r.article_id)) why.push('한 글에 두 번 썼다')
  if (why.length) skipped.push([r.article_id, why.join(' / ')])
  else {
    seen.add(r.article_id)
    ok.push({ ...r, payload, position })
  }
}
const db = await serviceDb()
// --paragraph-idx <n>(기본 902): 같은 글을 다시 쓴 판(화제 전환 탈락 고쳐 쓰기 · 2026-11-21)은 903 처럼 다른 문단 번호로 넣는다 — 옛 문항을 지우지 않고 새 판 품목이 새 문항을 싣는다.
const PIDX = arg('paragraph-idx') ? Number(arg('paragraph-idx')) : L.LEDGER_IRRELEVANT_PARAGRAPH_IDX
if (!Number.isInteger(PIDX) || PIDX < 902) throw new Error('--paragraph-idx 는 902 이상 정수')
// 옛 결정론 irrelevant 문항(남의 글 문장 · 문단 번호 0…)은 그대로 두고, 원장 길의 문항은 문단 번호 LEDGER_IRRELEVANT_PARAGRAPH_IDX 로 넣는다(유일 키 kind · ref_id · type · paragraph_idx).
const had = new Set((await selectIn(db, 'csat_dcp_items', 'id, ref_id, type, paragraph_idx', 'ref_id', ok.map((r) => r.article_id))).filter((x) => x.type === 'irrelevant' && x.paragraph_idx === PIDX).map((x) => x.ref_id))
const fresh = ok.filter((r) => !had.has(r.article_id))
console.log(`무관한 문장 · V${BAND} — 채운 것 ${rows.length} · 넣을 수 있는 것 ${ok.length} · **건너뛴 것 ${skipped.length}** · 이미 있음 ${ok.length - fresh.length} · **새로 넣을 것 ${fresh.length}**`)
for (const [who, m] of skipped) console.log(`    · ${String(who).slice(0, 8)}: ${m}`)
const byPos = [1, 2, 3, 4, 5].map((p) => fresh.filter((r) => r.position === p).length)
console.log(`  정답 자리 분포 ${byPos.join(' · ')}`)
if (fresh.length >= 8 && Math.max(...byPos) / fresh.length > 0.4) {
  console.error('❌ 정답 자리가 한쪽으로 40% 넘게 쏠렸다 — 끼울 자리를 고르게 한 뒤 다시 돌린다')
  process.exit(1)
}
if (!flag('commit')) {
  console.log('--commit 을 붙이면 적재한다.')
  process.exit(0)
}
const { data: inserted, error } = await db
  .from('csat_dcp_items')
  .insert(fresh.map((r) => ({ kind: 'article', ref_id: r.article_id, type: 'irrelevant', item_role: 'practice', payload: r.payload, answer_key: { position: r.position, rationale_ko: String(r.rationale_ko).trim() }, paragraph_idx: PIDX, v_level: BAND })))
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
    review_summary: { format: 'checkLedgerIrrelevantItem', source: { basis: 'ledger', ...ledgerOf.get(r.ref_id) } },
    run_id: RUN,
  })),
)
if (be) throw new Error('bank_item: ' + be.message)
console.log(`적재 ${inserted.length}건 · 은행 후보 행 ${inserted.length}건(run ${RUN})`)
