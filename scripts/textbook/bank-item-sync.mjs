// scripts/textbook/bank-item-sync.mjs
//
// **은행 검수 ④/④ — 검수 기록을 문항 상태로 옮긴다(K1 의 판정자는 이 스크립트 하나).**
// 문항마다 일곱 조건(bank-gate.ts judgeBankItem)을 지금 값으로 다시 본다:
//   ① csat_source_is_eligible(원글) ② 원글 source = 'original' ③ 형식 관문 — bank_item 후보 행은 item-drain-import 가
//   checkDrainItem 을 통과한 문항에만 만든다(review_summary.format 에 적힌다) ④ maker_model · maker_session
//   ⑤ 지금 판(reviewDigest)의 세 역할 pass ⑥ setter 모델 ≠ 만든 모델 · 가림 답 = 정답 ⑦ 세 역할 세션이 서로 다르고 만든 세션이 아님
// admitted 로 옮길 때 admitted_digest = DB 함수 bank_item_digest(payload, answer_key) — 읽는 함수가 같은 계산으로 대조한다.
// 사람이 손으로 admitted 를 쓰지 않는다. 이미 admitted 인 문항도 다시 본다(문항이 바뀌었으면 풀린다).
// 재실행 안전: 같은 입력 → 같은 상태. --commit 없이는 쓰지 않는다.
//
// 실행: pnpm dlx tsx scripts/textbook/bank-item-sync.mjs --run <id> [--commit]

import { flag, gate, requireRunId, reviewDigest, selectIn, serviceDb } from './_bank.mjs'

const RUN = requireRunId()
const COMMIT = flag('commit')
const db = await serviceDb()

const { data: bank, error } = await db.from('bank_item').select('*').eq('run_id', RUN).neq('state', 'retired').order('item_id')
if (error) throw new Error('bank_item: ' + error.message)
const ids = bank.map((b) => b.item_id)
const items = new Map((await selectIn(db, 'csat_dcp_items', 'id, ref_id, payload, answer_key', 'id', ids)).map((r) => [r.id, r]))
const reviews = await selectIn(db, 'csat_item_reviews', 'id, item_id, persona, verdict, checked, reviewer_model, reviewer_session, blind_answer, reviewed_digest', 'item_id', ids)
const arts = new Map((await selectIn(db, 'library_articles', 'id, source', 'id', [...new Set(bank.map((b) => b.source_article_id))])).map((a) => [a.id, a]))

const tally = {}
const changes = []
for (const b of bank) {
  const it = items.get(b.item_id)
  if (!it) continue
  const { data: eligible, error: e1 } = await db.rpc('csat_source_is_eligible', { p_article_id: b.source_article_id })
  if (e1) throw new Error('csat_source_is_eligible: ' + e1.message)
  const j = gate.judgeBankItem({
    sourceEligible: eligible === true && it.ref_id === b.source_article_id,
    sourceOriginal: arts.get(b.source_article_id)?.source === 'original',
    formatPass: b.review_summary?.format === 'checkDrainItem',
    maker: { model: b.maker_model, session: b.maker_session },
    answer: Number(it.answer_key?.answer) || null,
    currentDigest: reviewDigest(it.payload, it.answer_key),
    reviews: reviews.filter((r) => r.item_id === b.item_id),
  })
  tally[j.state] = (tally[j.state] ?? 0) + 1
  const summary = {
    ...(b.review_summary ?? {}),
    conditions: j.conditions,
    reasons: j.reasons,
    reviews: reviews.filter((r) => r.item_id === b.item_id).map((r) => ({ id: r.id, persona: r.persona, verdict: r.verdict, model: r.reviewer_model, session: r.reviewer_session, blind_answer: r.blind_answer })),
  }
  let admitted_digest = null
  if (j.state === 'admitted') {
    const { data: d, error: e2 } = await db.rpc('bank_item_digest', { p_payload: it.payload, p_answer_key: it.answer_key })
    if (e2) throw new Error('bank_item_digest: ' + e2.message)
    admitted_digest = d
  }
  const unchanged = b.state === j.state && (j.state !== 'admitted' || b.admitted_digest === admitted_digest)
  if (!unchanged)
    changes.push({
      item_id: b.item_id,
      state: j.state,
      admitted_digest,
      admitted_at: j.state === 'admitted' ? (b.state === 'admitted' && b.admitted_digest === admitted_digest ? b.admitted_at : new Date().toISOString()) : null,
      state_reason: j.reasons.join(' · ') || null,
      review_summary: summary,
      source_policy_version: 4,
      source_checked_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
}

console.log(`run ${RUN} — 문항 ${bank.length} · 판정 ${JSON.stringify(tally)} · 바뀔 것 ${changes.length}`)
for (const c of changes.slice(0, 20)) console.log(`  ${c.item_id} → ${c.state}${c.state_reason ? ' (' + c.state_reason + ')' : ''}`)
if (!COMMIT) {
  console.log('\n--commit 을 붙이면 상태를 쓴다.')
  process.exit(0)
}
// 한 번에 upsert — 루프 안 단건 쓰기를 만들지 않는다(row-write-budget). 바뀌지 않는 열은 지금 행에서 그대로 싣는다.
const byId = new Map(bank.map((b) => [b.item_id, b]))
const upserts = changes.map((c) => {
  const b = byId.get(c.item_id)
  return { ...c, source_article_id: b.source_article_id, maker_model: b.maker_model, maker_session: b.maker_session, maker_batch: b.maker_batch, run_id: RUN }
})
for (let i = 0; i < upserts.length; i += 200) {
  const { error: e3 } = await db.from('bank_item').upsert(upserts.slice(i, i + 200), { onConflict: 'item_id' })
  if (e3) throw new Error(`bank_item: ${e3.message}`)
}
console.log(`상태 ${changes.length}건을 썼다.`)
