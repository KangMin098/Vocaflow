// scripts/textbook/bank-item-sync.mjs
//
// **은행 검수 ④/④ — 검수 기록을 문항 상태로 옮긴다(K1 의 판정자는 이 스크립트 하나).**
// 문항마다 일곱 조건(bank-gate.ts judgeBankItem)을 지금 값으로 다시 본다:
//   ① csat_source_is_eligible(원글) — 또는 원장 길(S31 · 후보 행의 review_summary.source.basis = 'ledger'):
//      원장 판정 use · 판정한 본문 = 지금 본문 · 문항의 지문 = 판정한 구간(ledger-line.ts ledgerSourceEligible)
//   ② 원글 source = 'original' ③ 형식 관문 — bank_item 후보 행은 item-drain-import 가
//   checkDrainItem 을 통과한 문항에만 만든다(review_summary.format 에 적힌다) ④ maker_model · maker_session
//   ⑤ 지금 판(reviewDigest)의 세 역할 pass ⑥ setter 모델 ≠ 만든 모델 · 가림 답 = 정답 ⑦ 세 역할 세션이 서로 다르고 만든 세션이 아님
// admitted 로 옮길 때 admitted_digest = DB 함수 bank_item_digest(payload, answer_key) — 읽는 함수가 같은 계산으로 대조한다.
// 사람이 손으로 admitted 를 쓰지 않는다. 이미 admitted 인 문항도 다시 본다(문항이 바뀌었으면 풀린다).
// 재실행 안전: 같은 입력 → 같은 상태. --commit 없이는 쓰지 않는다.
//
// K1 선지만 풀이(2026-11-21): <dir>/optonly/*.options.out.json · optonly-last/*.last_sentence.out.json 을 읽어 review_summary.options_only 에 쌓고
//   options_only_judgement(solvedBy · complete)를 진단으로만 남긴다 — 상태를 바꾸지 않는다(2026-11-21 보정: 기출 38/40 · F 좋은 문항 8/8 이 풀림).
//   --require-optonly 는 아무 일도 하지 않는다(옛 명령 호환).
//
// 실행: pnpm dlx tsx scripts/textbook/bank-item-sync.mjs --run <id> [--dir <검수 폴더>] [--commit]

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

import { arg, flag, gate, readJson, requireRunId, reviewDigest, selectIn, serviceDb } from './_bank.mjs'
import { codexExecutionProof } from './_codex-execution.mjs'

const LEDGER = await import(pathToFileURL(path.join(path.dirname(fileURLToPath(import.meta.url)), '../../packages/library-pipeline/src/textbook/ledger-line.ts')).href)

const RUN = requireRunId()
const COMMIT = flag('commit')
if (flag('require-optonly')) console.log('--require-optonly: 선지만 풀이는 진단만이라 이 플래그는 무시한다.')
const DIR = path.resolve(arg('dir') ?? `scripts/textbook/bank-review/${RUN}`)
// 선지만 풀이 기록(파일) — 문항 id → [{pass, answer, reviewer_model, reviewer_session, digest}]
const ooFiles = new Map()
for (const [sub, pass] of [['optonly', 'options'], ['optonly-last', 'last_sentence']]) {
  const d = path.join(DIR, sub)
  for (const f of (fs.existsSync(d) ? fs.readdirSync(d) : []).filter((f) => /^chunk-\d+\./.test(f) && f.endsWith(`.${pass}.out.json`))) {
    const file = readJson(path.join(d, f))
    for (const it of file.items ?? []) {
      const a = Number(it.optonly_answer)
      if (!Number.isInteger(a) || a < 0 || a > 5) continue
      const list = ooFiles.get(it.id) ?? []
      list.push({ pass, answer: a, reviewer_model: String(file.reviewer_model ?? '').trim().toLowerCase(), reviewer_session: String(file.reviewer_session ?? '').trim(), digest: it.reviewed_digest ?? null })
      ooFiles.set(it.id, list)
    }
  }
}
const db = await serviceDb()

const { data: bank, error } = await db.from('bank_item').select('*').eq('run_id', RUN).neq('state', 'retired').order('item_id')
if (error) throw new Error('bank_item: ' + error.message)
const ids = bank.map((b) => b.item_id)
const items = new Map((await selectIn(db, 'csat_dcp_items', 'id, ref_id, payload, answer_key', 'id', ids)).map((r) => [r.id, r]))
const reviews = await selectIn(db, 'csat_item_reviews', 'id, item_id, persona, verdict, checked, reviewer_model, reviewer_session, blind_answer, reviewed_digest', 'item_id', ids)
const arts = new Map((await selectIn(db, 'library_articles', 'id, source', 'id', [...new Set(bank.map((b) => b.source_article_id))])).map((a) => [a.id, a]))
// 원장 길의 문항: 원장 행 · 구간 · 지금 본문을 한꺼번에 읽는다.
const viaLedger = bank.filter((b) => b.review_summary?.source?.basis === 'ledger')
const ledgerRows = new Map((await selectIn(db, 'source_ledger', 'id, article_id, decision, rubric_version, content_sha256', 'id', [...new Set(viaLedger.map((b) => b.review_summary.source.ledger_id))])).map((r) => [r.id, r]))
const spanRows = new Map((await selectIn(db, 'source_ledger_span', 'id, ledger_id, passage, span_content_sha256, self_contained, edit_need, para_from, para_to, sentence_from, sentence_to', 'id', [...new Set(viaLedger.map((b) => b.review_summary.source.span_id))])).map((r) => [r.id, r]))
const bodies = new Map((await selectIn(db, 'library_articles', 'id, content', 'id', [...new Set(viaLedger.map((b) => b.source_article_id))])).map((a) => [a.id, a.content]))
const itemTypes = new Map((await selectIn(db, 'csat_dcp_items', 'id, type', 'id', ids)).map((r) => [r.id, r.type]))

const tally = {}
const changes = []
for (const b of bank) {
  const it = items.get(b.item_id)
  if (!it) continue
  const src = b.review_summary?.source?.basis === 'ledger' ? b.review_summary.source : null
  let eligible = false
  let sourceCheck
  if (src) {
    const ledger = ledgerRows.get(src.ledger_id) ?? null
    const span = spanRows.get(src.span_id) ?? null
    const fit =
      ledger && span && ledger.article_id === b.source_article_id && span.ledger_id === ledger.id
        ? LEDGER.ledgerSourceEligible({ type: itemTypes.get(b.item_id), passage: String(LEDGER.ledgerRestoredPassage(itemTypes.get(b.item_id), it.payload, it.answer_key) ?? ''),articleContent: String(bodies.get(b.source_article_id) ?? ''), ledger, span, spanText: LEDGER.LEDGER_SPAN_NORMALIZED_TYPES.has(itemTypes.get(b.item_id)) ? LEDGER.ledgerSpanText(String(bodies.get(b.source_article_id) ?? ''), span) : null })
        : { ok: false, reason: 'no_ledger_row' }
    eligible = fit.ok
    sourceCheck = { basis: 'ledger', ok: fit.ok, reason: fit.ok ? null : fit.reason }
  } else {
    const { data, error: e1 } = await db.rpc('csat_source_is_eligible', { p_article_id: b.source_article_id })
    if (e1) throw new Error('csat_source_is_eligible: ' + e1.message)
    eligible = data === true
    sourceCheck = { basis: 'eligibility', ok: eligible, reason: null }
  }
  const answerNo = Number(['insert', 'vocab_choice', 'grammar_choice', 'irrelevant'].includes(itemTypes.get(b.item_id)) ? it.answer_key?.position : it.answer_key?.answer) || null
  const digestNow = reviewDigest(it.payload, it.answer_key)
  const codexExecution = String(b.maker_model).toLowerCase() === 'codex' ? codexExecutionProof(DIR, RUN, b.item_id, digestNow) ?? b.review_summary?.codex_execution ?? null : null
  // 앞서 쌓인 기록 + 파일 기록(같은 차례 · 판 · 세션은 파일 쪽이 덮는다)
  const ooKey = (r) => `${r.pass}|${r.digest}|${r.reviewer_session}`
  const ooMerged = new Map([...(b.review_summary?.options_only ?? []), ...(ooFiles.get(b.item_id) ?? [])].map((r) => [ooKey(r), r]))
  const ooRecords = [...ooMerged.values()]
  // 두 차례가 같은 세션이면(1차를 본 눈으로 2차를 풂) 그 판의 기록은 독립이 아니다 — 세지 않는다
  const ooValid = ooRecords.filter((r) => !ooRecords.some((o) => o !== r && o.digest === r.digest && o.pass !== r.pass && o.reviewer_session === r.reviewer_session))
  const ooApplies = !!gate.optionsOnlyPayload(itemTypes.get(b.item_id), it.payload, 'options')
  const oo = ooApplies ? { ...gate.judgeOptionsOnly(ooValid, { answer: answerNo, currentDigest: digestNow, makerSession: b.maker_session }), required: false } : null
  const j = gate.judgeBankItem({
    optionsOnly: oo,
    sourceEligible: eligible === true && it.ref_id === b.source_article_id,
    sourceOriginal: arts.get(b.source_article_id)?.source === 'original',
    formatPass: ['checkDrainItem', 'checkLedgerInsertItem', 'checkLedgerVocabItem', 'checkLedgerOrderItem', 'checkLedgerReferenceItem', 'checkLedgerIrrelevantItem'].includes(b.review_summary?.format),
    maker: { model: b.maker_model, session: b.maker_session },
    // 가림 답과 견줄 정답: 선지형은 answer, 문장 넣기 · 어휘(S47)는 position(1~5).
    answer: answerNo,
    currentDigest: digestNow,
    codexExecution,
    reviews: reviews.filter((r) => r.item_id === b.item_id),
  })
  tally[j.state] = (tally[j.state] ?? 0) + 1
  const summary = {
    ...(b.review_summary ?? {}),
    conditions: j.conditions,
    reasons: j.reasons,
    source_check: sourceCheck,
    ...(codexExecution ? { codex_execution: codexExecution } : {}),
    ...(ooRecords.length ? { options_only: ooRecords, options_only_judgement: oo } : {}),
    reviews: reviews.filter((r) => r.item_id === b.item_id).map((r) => ({ id: r.id, persona: r.persona, verdict: r.verdict, model: r.reviewer_model, session: r.reviewer_session, blind_answer: r.blind_answer })),
  }
  let admitted_digest = null
  if (j.state === 'admitted') {
    const { data: d, error: e2 } = await db.rpc('bank_item_digest', { p_payload: it.payload, p_answer_key: it.answer_key })
    if (e2) throw new Error('bank_item_digest: ' + e2.message)
    admitted_digest = d
  }
  const ooChanged = ooRecords.length !== (b.review_summary?.options_only ?? []).length
  const unchanged = !ooChanged && b.state === j.state && (j.state !== 'admitted' || b.admitted_digest === admitted_digest)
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
