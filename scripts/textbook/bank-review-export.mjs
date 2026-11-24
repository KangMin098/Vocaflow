// scripts/textbook/bank-review-export.mjs
//
// **은행 검수 ①/④ — 역할별 청크를 낸다(K1).** 기존 3인 검수(item-review-drain)의 세 역할을 그대로 쓰되,
// 역할마다 **다른 파일**로 내 서로의 판정을 보지 못하게 하고, 출제자(setter)에게는 정답 · 해설을 지운 가림판을 준다.
//
//   blind/chunk-NN.setter.blind.json   setter 1걸음 — 가림판. **가림판만 든 폴더**에 따로 둔다(정답이 든 파일과 같은 폴더에 두지 않는다 · S27).
//                                      blind_answer 를 채워 blind/chunk-NN.setter.blind.out.json 으로
//   chunk-NN.analyst.json              정답 · 해설 포함. 채워 chunk-NN.analyst.out.json
//   chunk-NN.tutor.json                정답 · 해설 포함. 채워 chunk-NN.tutor.out.json
//   (setter 2걸음은 bank-review-reveal.mjs 가 가림 답을 받은 뒤에 연다)
//   optonly/chunk-NN.options.json      K1 선지만 풀이 1차 — 발문 + 선지만(지문 · 정답 없음). 새 Claude 세션이 optonly_answer 를 채워 .out.json
//   optonly-last/chunk-NN.last_sentence.json  2차 — 발문 + 선지 + 지문 마지막 문장. 1차와 **다른** 새 세션. 면제 유형(넣기 · 순서 · 무관 · 지칭 · 어휘)은 싣지 않는다
//                                      bank-item-sync 가 진단으로만 남긴다(상태 불변 · 2026-11-21 보정)
//
// 역할 배정(F1 §3 K1): 문항을 claude 가 만들었으면 setter = codex · analyst = claude 의 새 세션 · tutor = codex 의 다른 세션.
//   각 청크에 `assign`(맡을 모델)을 적어 둔다 — 적재가 그대로 검사한다. 문항을 고친 세션(revisers)도 manifest 에 적는다 — 고친 세션은 검수하지 못한다.
// 대상: bank_item 가운데 그 실행(run)의 candidate · in_review · held 문항. 판은 저장된 행에서 찍는다(reviewDigest).
//   --changed-only: **지금 판의 판정이 하나도 없는 문항만**(고친 문항 · 아직 안 본 문항). 고치지 못해 held 로 남은 문항을 또 검수받지 않게(revise 는 한 번).
// 재실행 안전: 읽기만 한다. 앞 회차의 파일은 지우지 않고 `round-NN/` 으로 옮긴다 · 실행 기록(codex-runs.jsonl)은 폴더에 그대로 남는다.
//
// 실행: pnpm dlx tsx scripts/textbook/bank-review-export.mjs --run <id> [--codex-review] [--size 8] [--changed-only] [--only-articles <글 id JSON>] [--states <상태,…>] [--dir <폴더>]

import fs from 'node:fs'
import path from 'node:path'

import { arg, flag, gate, requireRunId, reviewDigest, selectIn, serviceDb, writeJson } from './_bank.mjs'

const RUN = requireRunId()
const SIZE = Number(arg('size') ?? 8)
const CHANGED_ONLY = flag('changed-only')
// --states <상태,…>(S47): 기본 candidate · in_review · held. 원장 판정 전이라 K1 ① 로 rejected 가 된 시험 묶음(넣기 다듬기)을 검수로 재려면 rejected 를 더한다 — 판정 기록만 쌓이고 상태는 판정기가 정한다
const STATES = String(arg('states') ?? 'candidate,in_review,held').split(',').map((x) => x.trim()).filter(Boolean)
// --only-articles <글 id 목록 JSON>[,…](S44): 그 글의 문항만 낸다 — 지문 관문(교차)에서 걸린 지문의 문항은 검수에 보내지 않는다(호출 · 토큰을 아낀다)
const ONLY_ARTICLES = arg('only-articles') ? new Set(String(arg('only-articles')).split(',').filter(Boolean).flatMap((f) => JSON.parse(fs.readFileSync(f, 'utf8')).map(String))) : null
const DIR = path.resolve(arg('dir') ?? `scripts/textbook/bank-review/${RUN}`)
const db = await serviceDb()

const { data: bank, error } = await db
  .from('bank_item')
  .select('item_id, state, maker_model, maker_session, maker_batch, review_summary, source_article_id')
  .eq('run_id', RUN)
  .in('state', STATES)
  .order('item_id')
if (error) throw new Error('bank_item: ' + error.message)
if (!bank?.length) {
  console.log(`검수할 문항이 없다(run ${RUN} · candidate/in_review/held 0)`)
  process.exit(0)
}
const ids = bank.map((b) => b.item_id)
const items = new Map((await selectIn(db, 'csat_dcp_items', 'id, type, v_level, payload, answer_key', 'id', ids)).map((r) => [r.id, r]))
const reviewedNow = new Set()
if (CHANGED_ONLY) {
  for (const r of await selectIn(db, 'csat_item_reviews', 'id, item_id, reviewed_digest', 'item_id', ids)) {
    const it = items.get(r.item_id)
    if (it && r.reviewed_digest === reviewDigest(it.payload, it.answer_key)) reviewedNow.add(r.item_id)
  }
}

// 명시적 Codex 인계 모드만 전 역할 Codex에 배정한다. 기존 manifest·회차의 배정은 바꾸지 않는다.
const CODEX_REVIEW = flag('codex-review')
const other = (m) => (String(m).toLowerCase() === 'claude' ? 'codex' : 'claude')
const tasks = []
let already = 0
let notGated = 0
for (const b of bank) {
  const r = items.get(b.item_id)
  if (!r) continue
  if (ONLY_ARTICLES && !ONLY_ARTICLES.has(String(b.source_article_id))) {
    notGated++
    continue
  }
  if (CHANGED_ONLY && reviewedNow.has(b.item_id)) {
    already++
    continue
  }
  const maker = { model: b.maker_model, session: b.maker_session }
  tasks.push({
    id: r.id,
    type: r.type,
    v_level: r.v_level,
    reviewed_digest: reviewDigest(r.payload, r.answer_key),
    maker,
    revisers: (b.review_summary?.revisions ?? []).map((v) => v.session).filter(Boolean),
    assign: CODEX_REVIEW ? { setter: 'codex', analyst: 'codex', tutor: 'codex' } : { setter: other(maker.model), analyst: maker.model, tutor: other(maker.model) },
    payload: r.payload,
    answer_key: r.answer_key,
  })
}
if (!tasks.length) {
  console.log(`내보낼 문항이 없다(run ${RUN} · 지금 판의 판정이 이미 있는 문항 ${already})`)
  process.exit(0)
}

// 앞 회차를 지우지 않는다 — round-NN/ 으로 옮긴다(실행 기록 codex-runs.jsonl 은 폴더에 남는다).
fs.mkdirSync(DIR, { recursive: true })
const old = fs.readdirSync(DIR).filter((f) => /^chunk-\d+\./.test(f) || ['manifest.json', 'blind', 'optonly', 'optonly-last'].includes(f))
if (old.length) {
  const n = fs.readdirSync(DIR).filter((f) => /^round-\d+$/.test(f)).length + 1
  const keep = path.join(DIR, `round-${String(n).padStart(2, '0')}`)
  fs.mkdirSync(keep)
  for (const f of old) fs.renameSync(path.join(DIR, f), path.join(keep, f))
  console.log(`앞 회차의 파일 ${old.length}개를 ${path.relative(process.cwd(), keep)} 로 옮겼다`)
}

let n = 0
for (let i = 0; i < tasks.length; i += SIZE) {
  n++
  const nn = String(n).padStart(2, '0')
  const part = tasks.slice(i, i + SIZE)
  const head = (persona) => ({ run: RUN, persona, model: part[0].assign[persona], note: `이 파일만 본다. 다른 역할의 파일 · 판정을 열지 않는다. 명세: scripts/textbook/bank-review/_PROMPT.md` })
  writeJson(path.join(DIR, 'blind', `chunk-${nn}.setter.blind.json`), {
    ...head('setter'),
    note: '이 폴더에는 가림판만 있다. 지문 · 발문 · 선지만 보고 풀어 blind_answer(1~5)를 적는다.',
    items: part.map((t) => ({ id: t.id, type: t.type, v_level: t.v_level, reviewed_digest: t.reviewed_digest, payload: gate.blindPayload(t.payload), blind_answer: null })),
    reviewer_model: '',
    reviewer_session: '',
  })
  for (const [pass, sub] of [['options', 'optonly'], ['last_sentence', 'optonly-last']]) {
    const oo = part.map((t) => ({ t, p: gate.optionsOnlyPayload(t.type, t.payload, pass) })).filter((x) => x.p)
    if (!oo.length) continue
    writeJson(path.join(DIR, sub, `chunk-${nn}.${pass}.json`), {
      run: RUN,
      persona: 'optonly',
      pass,
      model: 'claude',
      note:
        '이 폴더 밖의 파일을 열지 않는다. 지문 없이 발문 · 선지' + (pass === 'last_sentence' ? ' · 지문 마지막 문장' : '') +
        '만 보고 답을 고른다. 근거 없이 찍지 말고 고를 수 없으면 0. optonly_answer(0~5)를 채워 .out.json 으로. 명세: scripts/textbook/bank-review/_PROMPT.md 「선지만 풀이」',
      items: oo.map(({ t, p }) => ({ id: t.id, type: t.type, reviewed_digest: t.reviewed_digest, payload: p, optonly_answer: null })),
      reviewer_model: '',
      reviewer_session: '',
    })
  }
  for (const persona of ['analyst', 'tutor']) {
    writeJson(path.join(DIR, `chunk-${nn}.${persona}.json`), {
      ...head(persona),
      items: part.map((t) => ({ id: t.id, type: t.type, v_level: t.v_level, reviewed_digest: t.reviewed_digest, payload: t.payload, answer_key: t.answer_key, verdict: '', findings: [], checked: [] })),
      reviewer_model: '',
      reviewer_session: '',
    })
  }
}
writeJson(path.join(DIR, 'manifest.json'), {
  run: RUN,
  exported_at: new Date().toISOString(),
  changed_only: CHANGED_ONLY,
  chunks: n,
  items: tasks.map((t) => ({ id: t.id, maker: t.maker, revisers: t.revisers, assign: t.assign, reviewed_digest: t.reviewed_digest })),
})
console.log(
  `${path.relative(process.cwd(), DIR)} — 문항 ${tasks.length} · 청크 ${n} × 역할 셋(setter 는 blind/ 의 가림판부터)` +
    (CHANGED_ONLY ? ` · 지금 판의 판정이 이미 있어 뺀 문항 ${already}` : '') +
    (ONLY_ARTICLES ? ` · 고른 글 밖이라 뺀 문항 ${notGated}` : ''),
)
