// scripts/textbook/bank-review-export.mjs
//
// **은행 검수 ①/④ — 역할별 청크를 낸다(K1).** 기존 3인 검수(item-review-drain)의 세 역할을 그대로 쓰되,
// 역할마다 **다른 파일**로 내 서로의 판정을 보지 못하게 하고, 출제자(setter)에게는 정답 · 해설을 지운 가림판을 준다.
//
//   chunk-NN.setter.blind.json   setter 1걸음 — 가림판. blind_answer 를 채워 chunk-NN.setter.blind.out.json 으로
//   chunk-NN.analyst.json        정답 · 해설 포함. 채워 chunk-NN.analyst.out.json
//   chunk-NN.tutor.json          정답 · 해설 포함. 채워 chunk-NN.tutor.out.json
//   (setter 2걸음은 bank-review-reveal.mjs 가 가림 답을 받은 뒤에 연다)
//
// 역할 배정(F1 §3 K1): 문항을 claude 가 만들었으면 setter = codex · analyst = claude 의 새 세션 · tutor = codex 의 다른 세션.
//   각 청크에 `assign`(맡을 모델)을 적어 둔다 — 적재가 그대로 검사한다.
// 대상: bank_item 가운데 그 실행(run)의 candidate · in_review · held 문항. 판은 저장된 행에서 찍는다(reviewDigest).
// 재실행 안전: 읽기만 한다 · 청크 폴더를 새로 쓴다(--dir 기본 scripts/textbook/bank-review/<run>).
//
// 실행: pnpm dlx tsx scripts/textbook/bank-review-export.mjs --run <id> [--size 8] [--dir <폴더>]

import fs from 'node:fs'
import path from 'node:path'

import { arg, gate, requireRunId, reviewDigest, selectIn, serviceDb, writeJson } from './_bank.mjs'

const RUN = requireRunId()
const SIZE = Number(arg('size') ?? 8)
const DIR = path.resolve(arg('dir') ?? `scripts/textbook/bank-review/${RUN}`)
const db = await serviceDb()

const { data: bank, error } = await db
  .from('bank_item')
  .select('item_id, state, maker_model, maker_session, maker_batch')
  .eq('run_id', RUN)
  .in('state', ['candidate', 'in_review', 'held'])
  .order('item_id')
if (error) throw new Error('bank_item: ' + error.message)
if (!bank?.length) {
  console.log(`검수할 문항이 없다(run ${RUN} · candidate/in_review/held 0)`)
  process.exit(0)
}
const items = new Map((await selectIn(db, 'csat_dcp_items', 'id, type, v_level, payload, answer_key', 'id', bank.map((b) => b.item_id))).map((r) => [r.id, r]))

const other = (m) => (String(m).toLowerCase() === 'claude' ? 'codex' : 'claude')
const tasks = []
for (const b of bank) {
  const r = items.get(b.item_id)
  if (!r) continue
  const maker = { model: b.maker_model, session: b.maker_session }
  tasks.push({
    id: r.id,
    type: r.type,
    v_level: r.v_level,
    reviewed_digest: reviewDigest(r.payload, r.answer_key),
    maker,
    assign: { setter: other(maker.model), analyst: maker.model, tutor: other(maker.model) },
    payload: r.payload,
    answer_key: r.answer_key,
  })
}

fs.rmSync(DIR, { recursive: true, force: true })
let n = 0
for (let i = 0; i < tasks.length; i += SIZE) {
  n++
  const nn = String(n).padStart(2, '0')
  const part = tasks.slice(i, i + SIZE)
  const head = (persona) => ({ run: RUN, persona, model: part[0].assign[persona], note: `이 파일만 본다. 다른 역할의 파일 · 판정을 열지 않는다. 명세: scripts/textbook/bank-review/_PROMPT.md` })
  writeJson(path.join(DIR, `chunk-${nn}.setter.blind.json`), {
    ...head('setter'),
    items: part.map((t) => ({ id: t.id, type: t.type, v_level: t.v_level, reviewed_digest: t.reviewed_digest, payload: gate.blindPayload(t.payload), blind_answer: null })),
    reviewer_model: '',
    reviewer_session: '',
  })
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
  chunks: n,
  items: tasks.map((t) => ({ id: t.id, maker: t.maker, assign: t.assign, reviewed_digest: t.reviewed_digest })),
})
console.log(`${path.relative(process.cwd(), DIR)} — 문항 ${tasks.length} · 청크 ${n} × 역할 셋(setter 는 가림판부터)`)
