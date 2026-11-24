// scripts/textbook/bank-review-import.mjs
//
// **은행 검수 ③/④ — 세 역할의 판정을 적재한다.** csat_item_reviews 에 기존 열 + reviewer_model · reviewer_session · blind_answer.
// 거르는 것(넣지 않고 사유를 찍는다 — bank-gate.ts rejectBankReviewRow):
//   정의 밖 역할 · 판정 / 모델 · 세션이 빔 / 만든 세션 · **고친 세션**이 검수함 / checked 없는 pass / 판(digest) 없음
//   **지적문 · 확인 기록에 한글이 한 자도 없음(깨진 출력 — S27)**
//   setter: 만든 쪽과 같은 모델 · 가림 답 없음 · **잠긴 가림 답(blind/…setter.blind.out)과 다름**
//   청크의 assign(맡을 모델)과 다른 모델이 쓴 역할 파일 · 세 역할 가운데 두 역할의 세션이 같음
// 적재한 문항은 bank_item.state = in_review(판정은 bank-item-sync 가 한다).
// 재실행 안전: unique(item_id, persona) 에 upsert — 행이 늘지 않고 마지막 판정이 남는다. --commit 없이는 쓰지 않는다.
//
// 실행: pnpm dlx tsx scripts/textbook/bank-review-import.mjs --run <id> [--dir <폴더>] [--commit]

import fs from 'node:fs'
import path from 'node:path'

import { arg, flag, gate, readJson, requireRunId, serviceDb } from './_bank.mjs'
import { codexExecutionProof } from './_codex-execution.mjs'

const RUN = requireRunId()
const DIR = path.resolve(arg('dir') ?? `scripts/textbook/bank-review/${RUN}`)
const COMMIT = flag('commit')
const manifest = readJson(path.join(DIR, 'manifest.json'))
const metaById = new Map(manifest.items.map((m) => [m.id, m]))

const BLIND = path.join(DIR, 'blind')
const blindById = new Map()
for (const f of (fs.existsSync(BLIND) ? fs.readdirSync(BLIND) : []).filter((f) => /^chunk-\d+\.setter\.blind\.out\.json$/.test(f))) {
  const b = readJson(path.join(BLIND, f))
  for (const it of b.items ?? []) blindById.set(it.id, { answer: Number(it.blind_answer), session: b.reviewer_session, model: b.reviewer_model })
}

const rows = []
const skipped = []
const byItem = new Map()
for (const f of fs.readdirSync(DIR).filter((f) => /^chunk-\d+\.(setter|analyst|tutor)\.out\.json$/.test(f)).sort()) {
  const persona = f.match(/\.(setter|analyst|tutor)\.out\.json$/)[1]
  let file
  try {
    file = readJson(path.join(DIR, f))
  } catch (e) {
    skipped.push(`${f}: JSON 파싱 실패 — ${e.message}`)
    continue
  }
  for (const it of file.items ?? []) {
    const meta = metaById.get(it.id)
    if (!meta) {
      skipped.push(`${f}/${it.id}: 이 실행의 문항이 아니다`)
      continue
    }
    const row = {
      persona,
      verdict: String(it.verdict ?? ''),
      checked: Array.isArray(it.checked) ? it.checked.filter((s) => String(s).trim()) : [],
      findings: Array.isArray(it.findings) ? it.findings : [],
      reviewer_model: String(file.reviewer_model ?? '').trim().toLowerCase(),
      reviewer_session: String(file.reviewer_session ?? '').trim(),
      blind_answer: persona === 'setter' ? Number(it.blind_answer) : null,
      reviewed_digest: it.reviewed_digest ?? null,
    }
    const why = gate.rejectBankReviewRow(row, meta.maker, String(meta.maker.model).toLowerCase() === 'codex' ? codexExecutionProof(DIR, RUN, it.id, meta.reviewed_digest) : null)
    if (why) {
      skipped.push(`${it.id}/${persona}: ${why}`)
      continue
    }
    if ((meta.revisers ?? []).some((s) => String(s).trim().toLowerCase() === row.reviewer_session.toLowerCase())) {
      skipped.push(`${it.id}/${persona}: 문항을 고친 세션이 검수했다`)
      continue
    }
    if (row.reviewer_model !== String(meta.assign[persona]).toLowerCase()) {
      skipped.push(`${it.id}/${persona}: 맡을 모델(${meta.assign[persona]})과 다른 모델(${row.reviewer_model})`)
      continue
    }
    if (row.reviewed_digest !== meta.reviewed_digest) {
      skipped.push(`${it.id}/${persona}: 내보낸 판과 다른 판`)
      continue
    }
    if (persona === 'setter') {
      const locked = blindById.get(it.id)
      if (!locked || locked.answer !== row.blind_answer || locked.session !== row.reviewer_session) {
        skipped.push(`${it.id}/setter: 잠긴 가림 답 · 세션과 다르다`)
        continue
      }
    }
    const list = byItem.get(it.id) ?? []
    if (list.some((r) => r.persona === persona)) {
      skipped.push(`${it.id}/${persona}: 같은 역할이 두 번`)
      continue
    }
    list.push(row)
    byItem.set(it.id, list)
  }
}
// 세 역할의 세션이 겹치면 그 문항의 판정은 모두 넣지 않는다(독립이 아니다).
for (const [id, list] of byItem) {
  const sessions = list.map((r) => r.reviewer_session)
  if (new Set(sessions).size !== sessions.length) {
    skipped.push(`${id}: 두 역할의 세션이 같다 — 이 문항의 판정 ${list.length}건을 넣지 않는다`)
    continue
  }
  for (const r of list) rows.push({ item_id: id, ...r })
}

console.log(`${path.relative(process.cwd(), DIR)} — 적재할 판정 ${rows.length} · 문항 ${new Set(rows.map((r) => r.item_id)).size}`)
console.log(`  건너뜀 ${skipped.length}`)
for (const s of skipped) console.log('    ' + s)
if (!COMMIT) {
  console.log('\n--commit 을 붙이면 적재한다.')
  process.exit(0)
}

const db = await serviceDb()
let written = 0
for (let i = 0; i < rows.length; i += 100) {
  const chunk = rows.slice(i, i + 100).map((r) => ({ ...r, reviewed_at: new Date().toISOString() }))
  const { error } = await db.from('csat_item_reviews').upsert(chunk, { onConflict: 'item_id,persona' })
  if (error) {
    console.log(`  ✗ ${error.message}`)
    process.exit(1)
  }
  written += chunk.length
}
const ids = [...new Set(rows.map((r) => r.item_id))]
// 한 실행의 문항은 수백 개 안쪽이다 — 한 번의 update(루프 안 단건 쓰기를 만들지 않는다 · row-write-budget).
if (ids.length > 400) throw new Error(`문항이 ${ids.length}개 — 한 실행은 400개 안쪽으로 나눈다`)
if (ids.length) {
  const { error } = await db
    .from('bank_item')
    .update({ state: 'in_review', updated_at: new Date().toISOString() })
    .in('item_id', ids)
    .eq('run_id', RUN)
    .in('state', ['candidate', 'held'])
  if (error) throw new Error('bank_item: ' + error.message)
}
console.log(`적재 ${written}건 · 다음: bank-item-sync.mjs --run ${RUN}`)
