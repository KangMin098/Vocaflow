// scripts/textbook/bank-item-revise.mjs
//
// **은행 검수 — 고쳐서 다시 받는 줄(S27 · 시범의 임시 스크립트를 정식으로).** `revise` 를 받아 held 로 남은 문항을 한 번 고친다.
//
//   ① --export            held 문항과 세 역할의 지적을 한 파일로 낸다 → <청크 폴더>/revise/held.json
//                          (집필 세션이 읽고 같은 폴더에 held.out.json 을 쓴다 — 꼴은 아래)
//   ② --apply <파일>      고친 문항을 **형식 관문(checkDrainItem)에 다시 대고** csat_dcp_items 에 쓴다.
//                          고치는 것은 payload.choices · answer_key(answer · rationale_ko) 뿐 — **지문은 못 고친다**(달라지면 거절).
//                          앞 값은 <청크 폴더>/revise/before-<시각>.json 에 남긴다(되돌리기). 고친 세션은
//                          bank_item.review_summary.revisions[] 에 적는다(시각 · 모델 · 세션 · 앞 판 → 새 판) — 고친 세션은 그 문항을 검수하지 못한다(적재가 거른다).
//   그다음: bank-item-sync --commit(판이 바뀐 문항은 in_review 로) → bank-review-export --changed-only(판이 바뀐 문항만) → 세 역할 → 적재 → sync.
//
// held.out.json 의 꼴: 배열. 원소 { "id", "changed": true|false, "choices": [5], "answer": 1~5, "rationale_ko": "…", "note": "무엇을 고쳤나 / 왜 못 고쳤나" }
//   changed:false 는 건드리지 않는다(지문을 고쳐야만 풀리는 지적 등 — 억지로 고치지 않는다).
// 재실행 안전: 같은 파일을 다시 적용하면 이미 같은 값인 문항은 「같음」 으로 세고 넘어간다(판이 바뀌지 않는다 · 기록도 늘지 않는다).
// --commit 없이는 쓰지 않는다.
//
// 실행: pnpm dlx tsx scripts/textbook/bank-item-revise.mjs --run <id> --export
//       pnpm dlx tsx scripts/textbook/bank-item-revise.mjs --run <id> --apply <held.out.json> --reviser-session <세션> [--reviser-model claude] [--commit]
//       [--states held,in_review]  held 밖의 문항도 함께(S42 — 통과 문항에도 같은 흠이 있을 때) · 기본 held

import path from 'node:path'

import { arg, checkDrainItem, flag, readJson, requireRunId, reviewDigest, selectIn, serviceDb, writeJson } from './_bank.mjs'

const RUN = requireRunId()
const DIR = path.resolve(arg('dir') ?? `scripts/textbook/bank-review/${RUN}`, 'revise')
const db = await serviceDb()

// --states held,in_review(S42): 한 집필 세션의 버릇처럼 통과 문항에도 같은 흠(조사 등)이 있을 때 함께 고친다. 기본은 held 만.
const STATES = String(arg('states') ?? 'held').split(',').map((s) => s.trim()).filter((s) => ['held', 'in_review', 'candidate'].includes(s))
if (!STATES.length) throw new Error('--states 는 held · in_review · candidate 가운데서')
const { data: bank, error } = await db.from('bank_item').select('*').eq('run_id', RUN).in('state', STATES).order('item_id')
if (error) throw new Error('bank_item: ' + error.message)
const ids = bank.map((b) => b.item_id)
const itemRows = await selectIn(db, 'csat_dcp_items', '*', 'id', ids)
const items = new Map(itemRows.map((r) => [r.id, r]))

if (flag('export')) {
  const reviews = await selectIn(db, 'csat_item_reviews', 'id, item_id, persona, verdict, findings, reviewed_digest', 'item_id', ids)
  const out = bank
    .filter((b) => items.has(b.item_id))
    .map((b) => {
      const it = items.get(b.item_id)
      const now = reviewDigest(it.payload, it.answer_key)
      return {
        id: it.id,
        type: it.type,
        v_level: it.v_level,
        passage: it.payload.passage,
        stem_ko: it.payload.stem_ko,
        // 요약(요약문) · 함축(밑줄)은 그 글자를 봐야 고칠 수 있다(S33: 요약문 없이 내보내 고치는 쪽이 낱말을 요약문에 못 대 봤다). 이 줄에서 고치지는 못한다.
        ...(it.payload.summary_sentence ? { summary_sentence: it.payload.summary_sentence } : {}),
        ...(it.payload.underline ? { underline: it.payload.underline } : {}),
        choices: it.payload.choices,
        answer: it.answer_key.answer,
        rationale_ko: it.answer_key.rationale_ko,
        revised_before: (b.review_summary?.revisions ?? []).length,
        reviews: reviews.filter((r) => r.item_id === it.id && r.reviewed_digest === now).map((r) => ({ persona: r.persona, verdict: r.verdict, findings: r.findings })),
      }
    })
  const file = path.join(DIR, 'held.json')
  writeJson(file, out)
  console.log(`${path.relative(process.cwd(), file)} — held 문항 ${out.length}(이미 한 번 고친 문항 ${out.filter((o) => o.revised_before).length})`)
  process.exit(0)
}

const applyFile = arg('apply')
const SESSION = arg('reviser-session')
const MODEL = String(arg('reviser-model') ?? 'claude').toLowerCase()
if (!applyFile || !SESSION) {
  console.error('--export 또는 --apply <파일> --reviser-session <세션> 이 필요하다')
  process.exit(2)
}
const COMMIT = flag('commit')
const fixes = readJson(applyFile)
const byBank = new Map(bank.map((b) => [b.item_id, b]))
const skipped = []
const before = []
const itemUpserts = []
const bankUpserts = []
let unchanged = 0
let same = 0
const at = new Date().toISOString()
for (const f of fixes) {
  if (!f.changed) {
    unchanged++
    continue
  }
  const it = items.get(f.id)
  if (!it) {
    skipped.push(`${f.id}: 이 실행의 ${STATES.join('·')} 문항이 아니다`)
    continue
  }
  // 내용 일치(S47)의 선지마다 근거 줄은 answer_key.evidence 에 있다 — 고친 판에 새 근거가 오면 그것, 없으면 지금 근거로 관문에 댄다(LONG_A)
  const evidence = Array.isArray(f.evidence) ? f.evidence : it.answer_key?.evidence
  const v = checkDrainItem({ ...it.payload, article_id: it.ref_id, type: it.type, choices: f.choices, answer: f.answer, rationale_ko: f.rationale_ko, ...(evidence ? { evidence } : {}) }, it.type, it.v_level)
  if (!v.ok) {
    skipped.push(`${f.id}: 형식 관문 — ${v.reason}`)
    continue
  }
  if (v.passage !== it.payload.passage) {
    skipped.push(`${f.id}: 지문이 달라진다 — 지문은 이 줄에서 고치지 않는다`)
    continue
  }
  const payload = { ...it.payload, choices: v.choices }
  const answer_key = { ...it.answer_key, answer: v.answer, rationale_ko: String(f.rationale_ko).trim(), ...(Array.isArray(f.evidence) ? { evidence: f.evidence } : {}) }
  const from = reviewDigest(it.payload, it.answer_key)
  const to = reviewDigest(payload, answer_key)
  if (from === to) {
    same++
    continue
  }
  before.push({ id: it.id, payload: it.payload, answer_key: it.answer_key })
  itemUpserts.push({ ...it, payload, answer_key })
  const b = byBank.get(it.id)
  bankUpserts.push({
    ...b,
    review_summary: { ...(b.review_summary ?? {}), revisions: [...(b.review_summary?.revisions ?? []), { at, model: MODEL, session: SESSION, from, to, note: String(f.note ?? '').slice(0, 400) }] },
    updated_at: at,
  })
}
console.log(`run ${RUN} — 고칠 것 ${itemUpserts.length} · 같음 ${same} · 안 고침(changed:false) ${unchanged} · 거른 것 ${skipped.length}`)
for (const s of skipped) console.log('    ' + s)
if (!COMMIT) {
  console.log('\n--commit 을 붙이면 쓴다.')
  process.exit(0)
}
if (!itemUpserts.length) process.exit(0)
// 앞 값을 먼저 남긴다 — 쓰다 멈춰도 되돌릴 수 있게.
const keep = path.join(DIR, `before-${at.replace(/[:.]/g, '-')}.json`)
writeJson(keep, { run: RUN, at, reviser: { model: MODEL, session: SESSION }, items: before })
// 한 번에 upsert — 루프 안 단건 쓰기를 만들지 않는다(row-write-budget). 바뀌지 않는 열은 읽은 행에서 그대로 싣는다.
for (let i = 0; i < itemUpserts.length; i += 100) {
  const { error: e1 } = await db.from('csat_dcp_items').upsert(itemUpserts.slice(i, i + 100), { onConflict: 'id' })
  if (e1) throw new Error('csat_dcp_items: ' + e1.message)
}
for (let i = 0; i < bankUpserts.length; i += 100) {
  const { error: e2 } = await db.from('bank_item').upsert(bankUpserts.slice(i, i + 100), { onConflict: 'item_id' })
  if (e2) throw new Error('bank_item: ' + e2.message)
}
console.log(`고친 문항 ${itemUpserts.length}건을 썼다 · 앞 값 ${path.relative(process.cwd(), keep)} · 다음: bank-item-sync.mjs --run ${RUN} --commit → bank-review-export.mjs --run ${RUN} --changed-only`)
