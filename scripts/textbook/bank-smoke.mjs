// scripts/textbook/bank-smoke.mjs
//
// **은행 뼈대 연기 시험(합성 행 · 스스로 치운다).** 실제 생산이 아니다 — 이미 있는 자체 작성 문항 4개를 골라
// 합성 실행 id(smoke-…)로 bank_item 후보를 만들고, 검수 파일을 흉내 내 채운 뒤
// export → reveal → import → sync → compose 를 끝까지 돌려 상태 · 품목을 확인하고, **넣은 것을 모두 지운다.**
//   고르는 문항: 원글이 자체 작성 · 원천 적격 · 기존 검수 행이 없음(기존 csat_item_reviews 를 덮지 않으려고).
//   지우는 것: 이 실행의 bank_* 행 · 이 실행이 넣은 csat_item_reviews 행(세션 이름이 smoke- 로 시작) · 청크 폴더.
// 학습자 함수(bank_lesson_items · bank_grade_item · bank_progress …)의 시험은 bank-db-smoke.sql(되돌림으로 끝남)이 한다.
//
// 실행: pnpm dlx tsx scripts/textbook/bank-smoke.mjs --commit   (없으면 고를 문항만 보여 준다)

import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

import { flag, readJson, selectIn, serviceDb, writeJson } from './_bank.mjs'

const COMMIT = flag('commit')
const RUN = `smoke-${Date.now().toString(36)}`
const DIR = path.resolve(`scripts/textbook/bank-review/${RUN}`)
const db = await serviceDb()
const tsx = (script, args) =>
  execFileSync(process.execPath, [...process.execArgv, path.resolve('scripts/textbook', script), ...args], { encoding: 'utf8' })

// ── 문항 고르기 ───────────────────────────────────────────────────────
const { data: cands, error } = await db
  .from('csat_dcp_items')
  .select('id, type, ref_id, answer_key')
  .in('type', ['topic', 'main_point'])
  .eq('kind', 'article')
  .order('id')
  .limit(400)
if (error) throw new Error(error.message)
const arts = new Map((await selectIn(db, 'library_articles', 'id, source', 'id', [...new Set(cands.map((c) => c.ref_id))])).map((a) => [a.id, a]))
const reviewed = new Set((await selectIn(db, 'csat_item_reviews', 'item_id', 'item_id', cands.map((c) => c.id))).map((r) => r.item_id))
const picked = []
const usedArt = new Set()
for (const want of ['topic', 'topic', 'main_point', 'main_point']) {
  for (const c of cands) {
    if (c.type !== want || picked.includes(c) || usedArt.has(c.ref_id) || reviewed.has(c.id)) continue
    if (arts.get(c.ref_id)?.source !== 'original') continue
    const { data: ok } = await db.rpc('csat_source_is_eligible', { p_article_id: c.ref_id })
    if (ok !== true) continue
    picked.push(c)
    usedArt.add(c.ref_id)
    break
  }
}
console.log(`실행 ${RUN} · 고른 문항 ${picked.length}: ${picked.map((p) => `${p.type}:${p.id.slice(0, 8)}`).join(' ')}`)
if (picked.length < 4) throw new Error('조건에 맞는 문항이 4개 안 된다')
if (!COMMIT) process.exit(0)

const created = { run: RUN, items: picked.map((p) => p.id) }
const results = []
const check = (name, cond, detail = '') => {
  results.push({ name, ok: Boolean(cond), detail })
  console.log(`${cond ? 'PASS' : 'FAIL'} ${name}${detail ? ' — ' + detail : ''}`)
}
try {
  const { error: e1 } = await db.from('bank_item').insert(
    picked.map((p) => ({ item_id: p.id, source_article_id: p.ref_id, maker_model: 'claude', maker_session: 'smoke-maker', run_id: RUN, review_summary: { format: 'checkDrainItem' } })),
  )
  if (e1) throw new Error('bank_item: ' + e1.message)

  tsx('bank-review-export.mjs', ['--run', RUN, '--size', '8'])
  const ans = new Map(picked.map((p) => [p.id, Number(p.answer_key?.answer)]))
  const wrong = picked[3].id // 이 문항은 가림 답이 틀리게 → rejected 여야 한다
  const blind = readJson(path.join(DIR, 'blind', 'chunk-01.setter.blind.json'))
  check('가림판에 정답 · 해설이 없다', blind.items.every((i) => !('answer_key' in i) && !JSON.stringify(i.payload).includes('rationale_ko')))
  writeJson(path.join(DIR, 'blind', 'chunk-01.setter.blind.out.json'), {
    ...blind,
    reviewer_model: 'codex',
    reviewer_session: 'smoke-setter',
    items: blind.items.map((i) => ({ ...i, blind_answer: i.id === wrong ? (ans.get(i.id) % 5) + 1 : ans.get(i.id) })),
  })
  tsx('bank-review-reveal.mjs', ['--run', RUN])
  const fill = (persona, model, session) => {
    const src = readJson(path.join(DIR, persona === 'setter' ? 'chunk-01.setter.json' : `chunk-01.${persona}.json`))
    writeJson(path.join(DIR, `chunk-01.${persona}.out.json`), {
      ...src,
      reviewer_model: model,
      reviewer_session: session,
      items: src.items.map((i) => ({ ...i, verdict: 'pass', checked: ['합성 시험 — 내용 판정 아님'] })),
    })
  }
  fill('setter', 'codex', 'smoke-setter')
  fill('analyst', 'claude', 'smoke-analyst')
  fill('tutor', 'codex', 'smoke-tutor')
  const imp = tsx('bank-review-import.mjs', ['--run', RUN, '--commit'])
  check('적재가 판정 12건을 받는다', /적재 12건/.test(imp), imp.split('\n').find((l) => l.startsWith('적재')) ?? '')
  tsx('bank-item-sync.mjs', ['--run', RUN, '--commit'])
  const { data: states } = await db.from('bank_item').select('item_id, state, admitted_digest, state_reason').eq('run_id', RUN)
  const st = new Map(states.map((s) => [s.item_id, s]))
  check('가림 답이 맞은 세 문항은 admitted', picked.slice(0, 3).every((p) => st.get(p.id)?.state === 'admitted'))
  check('가림 답이 틀린 문항은 rejected', st.get(wrong)?.state === 'rejected', st.get(wrong)?.state_reason ?? '')
  const { data: cur } = await db.rpc('bank_item_is_current', { p_item_id: picked[0].id })
  check('admitted 문항은 지금 판과 같다', cur === true)

  const specPath = path.join(DIR, 'slot.json')
  writeJson(specPath, { run: RUN, slot: 'smoke', title: '합성 시험 품목', basis: 'kice3', map_task: 'R3', unit_types: ['topic', 'main_point'], lessons_per_unit: 1, items_per_lesson: 1 })
  const c1 = tsx('bank-compose.mjs', ['--spec', specPath])
  const c2 = tsx('bank-compose.mjs', ['--spec', specPath])
  check('엮기 미리보기가 결정론', c1 === c2)
  tsx('bank-compose.mjs', ['--spec', specPath, '--commit', '--open'])
  const { data: prods } = await db.from('bank_product').select('id, state, units, passage_band').eq('run_id', RUN)
  check('품목 하나가 open 으로', prods?.length === 1 && prods[0].state === 'open', JSON.stringify(prods?.[0] ?? {}))
  const { data: outline } = await db.from('bank_unit').select('no, item_type, bank_lesson(no, bank_lesson_item(pos, item_id))').eq('product_id', prods[0].id).order('no')
  const placed = outline.flatMap((u) => u.bank_lesson.flatMap((l) => l.bank_lesson_item.map((x) => x.item_id)))
  check('품목에 rejected 문항이 없다', !placed.includes(wrong))
  check('단원 2 · 문항 2 · 같은 글 없음', outline.length === 2 && placed.length === 2 && new Set(placed.map((id) => picked.find((p) => p.id === id).ref_id)).size === 2)
  let again = ''
  try {
    tsx('bank-compose.mjs', ['--spec', specPath, '--commit'])
  } catch (e) {
    again = String(e.stdout ?? '') + String(e.stderr ?? '')
  }
  check('같은 자리를 다시 엮으면 거절', /이미 있다/.test(again))
} finally {
  // ── 치우기 ──────────────────────────────────────────────────────────
  const { data: prods } = await db.from('bank_product').select('id').eq('run_id', RUN)
  for (const p of prods ?? []) await db.from('bank_product').delete().eq('id', p.id) // 단원 · 꼭지 · 차례는 cascade
  const { error: d1 } = await db.from('csat_item_reviews').delete().in('item_id', created.items).like('reviewer_session', 'smoke-%')
  const { error: d2 } = await db.from('bank_item').delete().eq('run_id', RUN)
  fs.rmSync(DIR, { recursive: true, force: true })
  const { count: left } = await db.from('bank_item').select('*', { count: 'exact', head: true }).eq('run_id', RUN)
  const { count: leftRv } = await db.from('csat_item_reviews').select('*', { count: 'exact', head: true }).in('item_id', created.items)
  console.log(`치움: bank_product ${prods?.length ?? 0} · 검수 행(smoke) ${d1 ? 'ERR ' + d1.message : 'ok'} · bank_item ${d2 ? 'ERR ' + d2.message : 'ok'} · 남은 bank_item ${left} · 남은 검수 행 ${leftRv}`)
  const failed = results.filter((r) => !r.ok).length
  console.log(`결과 ${results.length - failed}/${results.length} 통과`)
  process.exitCode = failed ? 1 : 0
}
