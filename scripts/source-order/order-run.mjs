// scripts/source-order/order-run.mjs
//
// 원천 자리 주문 집행(3단계) — source_slot_order 의 write 주문을 옛 작업 E 집필 길(_h/write · e8-*)과 잇는다.
//   ① --start  : write · queued 주문 하나(--id <uuid> 또는 --next)를 집어 집필 요청 파일을 만들고 running 으로 바꾼다.
//               요청 파일 scripts/source-order/work/<무리>/WRITE_REQUEST.json = { order_id, group, band, level(H1|H2|H3|M2), target_type, count, stop_rule }
//               집필(씨앗 → 설계 → 집필 → 되읽기)은 에이전트/Codex 몫이다: e8-orders-r* · e8-continue 에 level · target_type · count 를 넘긴다.
//   ② --import : 집필 결과(_h/write/out/<무리>/E8_RESULT.json)를 라운드로 더해 progress { done, rounds:[{group, planned, passed, pass_rate}] } 를
//               admin_set_source_slot_order_status 로 넣는다. 상태 = 멈춤 규칙(DB 가 강제) > done ≥ target_count → done > running.
// read 주문(kind=read · 원천을 읽어서 채움):
//   ①' --start --kind read (--id | --next) [--round N] : 주문의 source 에서 원장 판정이 없는 글(권리 사용 가능 · 비보관 · 본문 있음)을
//               target_count 만큼 id 차례로 골라 work/<무리>/READ_REQUEST.json(= census-export1_1 의 ids_file 꼴 { batch, count, rows:[{id, source_id}] })을 쓴다.
//               판정(작업 G census 1.1 깊은 읽기 → census-ledger-export → source-ledger-load → 띠 v21 → band-rows-any → ledger-band-load)은 에이전트 몫.
//               --round N(running 주문의 다음 라운드)은 앞 라운드에서 고른 글을 빼고 고른다(판정 전이어도 겹치지 않게).
//               --ids <ORDER_DRAFT.json>(source-order/paper-filter.mjs 의 거름 초안)이면 id 차례 대신 초안 글을 초안 차례로 고르고(같은 관문),
//               rows[] 에 후보 문단 번호 candidate_paras [[from, to, words]…](census sections() 문단 번호)를 싣는다.
//   ②' --import --id <uuid> --group <무리,…> : 무리 글들의 원장 · 구간 · 띠를 세어 라운드 { planned, judged, passage_spans, passed(그 band in/edge 구간), typed, pass_rate = passed/passage_spans } 로 넣는다.
//               done = passed 누계(그 띠 안 구간 수). 아직 하나도 적재 안 된 무리는 건너뛴다.
// 기본은 미리보기(--dry-run) — 쓰려면 --commit. 재실행 안전: 요청 파일은 같은 주문 → 같은 내용 · 이미 넣은 무리는 다시 세지 않는다.
// DB 는 서비스 역할(기존 로더 _bank.mjs serviceDb)로 RPC 만 부른다. 이 worktree 에 .env.local 이 없으면 cwd 를 main-serving 으로:
//   cd D:/workspace/projects/vocaflow/main
//   pnpm dlx tsx D:/workspace/projects/vocaflow/worktrees/Vocaflow-source-admin/scripts/source-order/order-run.mjs --start --next [--commit]
//   pnpm dlx tsx D:/workspace/projects/vocaflow/worktrees/Vocaflow-source-admin/scripts/source-order/order-run.mjs --import --id <uuid> --group <e8 무리>[,<무리>…] [--commit]

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { arg, flag, readJson, selectIn, serviceDb, writeJson } from '../textbook/_bank.mjs'
import { AS_TYPE_TO_FIT } from '../source-fit/_fit.mjs'
import { mapLedgerSpan } from '../source-genre/_ledger-map.mjs'
import { specForOrder } from './_order-fit.mjs'
import { buildReadRequest, buildWriteRequest, mergeRounds, nextStatus, pickOrder, readGroup, readResultRow, readRound, selectReadCandidates, selectReadFromDraft } from './_order.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const E_OUT = arg('e-out') ?? 'D:/workspace/projects/vocaflow/materials/vocaflow-csat-redesign-20261114/_h/write/out'
const COMMIT = flag('commit')
const mode = flag('start') ? 'start' : flag('import') ? 'import' : null
if (!mode) {
  console.error('--start (--id <uuid> | --next) 또는 --import --id <uuid> --group <무리,…> 가 필요하다 · 쓰려면 --commit')
  process.exit(2)
}

const db = await serviceDb()
async function orders() {
  const { data, error } = await db.rpc('admin_source_slot_orders', { p_status: null })
  if (error) throw new Error(`admin_source_slot_orders: ${error.message}`)
  return data ?? []
}
async function setStatus(id, status, progress, result) {
  const { error } = await db.rpc('admin_set_source_slot_order_status', { p_id: id, p_status: status, p_progress: progress, p_result: result })
  if (error) throw new Error(`admin_set_source_slot_order_status: ${error.message}`)
}

if (mode === 'start') {
  const all = await orders()
  const kind = arg('kind') ?? (arg('id') ? all.find((o) => o.id === arg('id'))?.kind : null) ?? 'write'
  const round = Number(arg('round') ?? 1)
  // 다음 라운드(--round > 1)는 running · done 주문도 받는다(같은 주문의 다음 묶음 — 집필 수는 찼지만 띠가 목표에 못 미친 주문을 다시 연다).
  const list = round > 1 ? all.map((o) => (o.id === arg('id') && ['running', 'done'].includes(o.status) ? { ...o, status: 'queued' } : o)) : all
  const pick = pickOrder(list, { id: arg('id'), next: flag('next'), kind })
  if (pick.error) { console.error(`고를 주문 없음: ${pick.error}`); process.exit(pick.error.startsWith('no_queued_') ? 0 : 2) }
  if (kind === 'read') { await startRead(all.find((o) => o.id === pick.order.id), round); process.exit(0) }
  const req = buildWriteRequest(pick.order, { count: arg('count') ? Number(arg('count')) : null, round })
  const file = path.join(ROOT, 'scripts/source-order/work', req.group, 'WRITE_REQUEST.json')
  console.log(JSON.stringify({ mode, commit: COMMIT, request: req, file: path.relative(ROOT, file) }, null, 2))
  if (COMMIT) {
    writeJson(file, req)
    await setStatus(req.order_id, 'running', { ...(pick.order.progress ?? {}), group: req.group, request_file: path.relative(ROOT, file).replace(/\\/g, '/') }, null)
    console.log(`running 으로 바꿈 · 요청 파일 ${file}`)
  } else console.log('미리보기 — 쓰지 않았다(쓰려면 --commit)')
}

if (mode === 'import') {
  const id = arg('id')
  const groups = String(arg('group') ?? '').split(',').map((s) => s.trim()).filter(Boolean)
  if (!id || !groups.length) { console.error('--id <uuid> --group <무리,…> 가 필요하다'); process.exit(2) }
  const order = (await orders()).find((o) => o.id === id)
  if (!order) { console.error('주문 없음'); process.exit(2) }
  if (!['running', 'queued'].includes(order.status)) { console.error(`집행 중인 주문이 아니다(${order.kind}/${order.status})`); process.exit(2) }
  if (order.kind === 'read') { await importRead(order, groups); process.exit(0) }
  const results = []
  const missing = []
  for (const g of groups) {
    const f = path.join(E_OUT, g, 'E8_RESULT.json')
    if (!fs.existsSync(f)) { missing.push(g); continue }
    const r = JSON.parse(fs.readFileSync(f, 'utf8'))
    results.push({ group: g, planned: r.planned, passed: r.passed })
  }
  const { progress, added } = mergeRounds(order.progress, results)
  const status = nextStatus(order, progress)
  console.log(JSON.stringify({ mode, commit: COMMIT, order_id: id, added_rounds: added, skipped_missing: missing, progress, status }, null, 2))
  if (COMMIT) {
    if (!added) console.log('새 무리 없음 — 쓰지 않았다')
    else {
      await setStatus(id, status, progress, status === 'running' ? null : { finished_by: 'order-run', done: progress.done, target: order.target_count })
      const after = (await orders()).find((o) => o.id === id)
      console.log(`넣음 — DB 상태 ${after?.status}(멈춤 규칙은 DB 가 강제)`)
    }
  } else console.log('미리보기 — 쓰지 않았다(쓰려면 --commit)')
}

// ── read 주문 ────────────────────────────────────────────────────────────────
async function readAllArticles(source) {
  const rows = []
  for (let last = null; ; ) {
    let q = db.from('library_articles').select('id, source, source_id, status, copyright_safe_in_kr, display_only, content_hash').eq('source', source).neq('status', 'archived').order('id').limit(1000)
    if (last) q = q.gt('id', last)
    const { data, error } = await q
    if (error) throw new Error(`library_articles: ${error.message}`)
    rows.push(...data.map((a) => ({ ...a, has_content: Boolean(a.content_hash) })))
    if (data.length < 1000) break
    last = data[data.length - 1].id
  }
  return rows
}

async function startRead(order, round) {
  if (!order.source) { console.error('read 주문에 source 가 없다'); process.exit(2) }
  const rows = await readAllArticles(order.source)
  const judged = new Set((await selectIn(db, 'source_ledger', 'id, article_id', 'article_id', rows.map((r) => r.id))).map((l) => l.article_id))
  // 앞 라운드에서 이미 고른 글(판정 전일 수 있다)은 뺀다.
  for (let r = 1; r < round; r++) {
    const f = path.join(ROOT, 'scripts/source-order/work', readGroup(order, r), 'READ_REQUEST.json')
    if (fs.existsSync(f)) for (const x of readJson(f).rows) judged.add(x.id)
  }
  // --ids <ORDER_DRAFT.json>(paper-filter 거름 초안): 초안 글만 초안 차례로 · 같은 관문 · 후보 문단 번호를 요청에 싣는다.
  const draftFile = arg('ids')
  const draft = draftFile ? readJson(path.resolve(draftFile)) : null
  const { picked, dropped } = draft
    ? selectReadFromDraft(rows, judged, draft.articles ?? [], { source: order.source, count: order.target_count })
    : selectReadCandidates(rows, judged, { source: order.source, count: order.target_count })
  const req = { ...buildReadRequest(order, picked, round), ...(draft ? { draft_file: path.relative(ROOT, path.resolve(draftFile)).split(path.sep).join('/'), draft_rule: draft.rule_rev ?? null } : {}) }
  const file = path.join(ROOT, 'scripts/source-order/work', req.batch, 'READ_REQUEST.json')
  console.log(JSON.stringify({ mode, kind: 'read', commit: COMMIT, order_id: order.id, group: req.batch, source: order.source, population: rows.length, picked: picked.length, dropped, file: path.relative(ROOT, file) }, null, 2))
  if (!picked.length) { console.log('고를 글 없음 — 판정이 없는 글이 남지 않았다'); return }
  if (COMMIT) {
    writeJson(file, req)
    const prev = order.progress ?? {}
    const groups = [...new Set([...(prev.read_groups ?? []), req.batch])]
    await setStatus(order.id, 'running', { ...prev, read_groups: groups, request_file: path.relative(ROOT, file).split(path.sep).join('/') }, null)
    console.log(`running · 요청 파일 ${file}`)
    console.log('다음(에이전트): census-export1_1 에 이 ids 파일로 무리를 더해 깊은 읽기 → census-ledger-export → source-ledger-load → 띠 판정 → band-rows-any → ledger-band-load → --import')
  } else console.log('미리보기 — 쓰지 않았다(쓰려면 --commit)')
}

/** 표가 아직 없음(마이그레이션 적용 전) — 그 판정만 「안 됨」으로 두고 넘어간다. 다른 오류는 던진다. */
function missingTable(e) { return /PGRST205|42P01|could not find the table|does not exist/i.test(`${e?.code ?? ''} ${e?.message ?? ''}`) }

async function importRead(order, groups) {
  // W6 — 주문 규격(같은 띠 × 유형의 자리 규격 합) · 없으면 갈래 · 구조는 「판정 안 됨」.
  const specRes = await db.from('source_slot_spec').select('band, item_type, genre_mix, structure_req').eq('band', order.band).eq('item_type', order.type)
  if (specRes.error && !missingTable(specRes.error)) throw new Error(`source_slot_spec: ${specRes.error.message}`)
  const spec = specForOrder(specRes.data ?? [], order.band, order.type)
  const stats = []
  const missing = []
  for (const g of groups) {
    const f = path.join(ROOT, 'scripts/source-order/work', g, 'READ_REQUEST.json')
    if (!fs.existsSync(f)) { missing.push(g); continue }
    const ids = readJson(f).rows.map((r) => r.id)
    const ledger = await selectIn(db, 'source_ledger', 'id, article_id', 'article_id', ids)
    const spans = (await selectIn(db, 'source_ledger_span', 'id, ledger_id, passage, genre, domain, span_content_sha256', 'ledger_id', ledger.map((l) => l.id))).filter((s) => s.passage)
    const sha = new Map(spans.map((s) => [s.id, s.span_content_sha256]))
    const allBands = (await selectIn(db, 'source_ledger_span_band', 'id, span_id, ruler_version, span_content_sha256, exam_band, band_fit, as_type', 'span_id', spans.map((s) => s.id)))
      .filter((b) => b.ruler_version === 'exam-band-2.1' && b.span_content_sha256 === sha.get(b.span_id))
    const bands = allBands.filter((b) => b.exam_band === order.band && ['in', 'edge'].includes(b.band_fit))
    // 갈래 = 1.1 genre → mode · register(source_span_register) / 구조 = source_span_structure(이 유형 · 해시 일치분) — 해시가 다르면 판정 없음으로.
    const spanById = new Map(spans.map((s) => [s.id, s]))
    const reg = new Map((await selectIn(db, 'source_span_register', 'span_id, span_content_sha256, register', 'span_id', spans.map((s) => s.id), 'span_id'))
      .filter((r) => r.span_content_sha256 === sha.get(r.span_id)).map((r) => [r.span_id, r.register]))
    let struct = new Map()
    try {
      struct = new Map((await selectIn(db, 'source_span_structure', 'id, span_id, span_content_sha256, item_type, missing', 'span_id', spans.map((s) => s.id)))
        .filter((r) => r.item_type === order.type && r.span_content_sha256 === sha.get(r.span_id)).map((r) => [r.span_id, { missing: r.missing ?? [] }]))
    } catch (e) { if (!missingTable(e)) throw e }
    const fitOf = allBands.map((b) => ({ mode: mapLedgerSpan(spanById.get(b.span_id) ?? {}).mode, register: reg.get(b.span_id) ?? null, structure: struct.get(b.span_id) ?? null }))
    stats.push({ group: g, articles: ids.length, judged: new Set(ledger.map((l) => l.article_id)).size, passage_spans: spans.length,
      band_spans: bands.length, typed_spans: bands.filter((b) => AS_TYPE_TO_FIT[b.as_type] === order.type).length, all_bands: allBands, fit_of: fitOf })
  }
  const rounds = stats.map(readRound)
  const notYet = stats.filter((_, i) => !rounds[i]).map((s) => s.group)
  const { progress, added } = mergeRounds(order.progress, rounds.filter(Boolean))
  const status = nextStatus(order, progress)
  // 결과 표(source_slot_order_result) — 라운드마다 한 행 · 라운드 번호 = progress.rounds 안 차례 · (order_id, round) 유일이라 다시 돌려도 한 행(멱등 · 같은 값이면 덮어씀).
  const resultRows = []
  for (const st of stats) {
    const idx = progress.rounds.findIndex((r) => r.group === st.group)
    if (idx < 0) continue
    const { row, why } = readResultRow(order, { round: idx + 1, passageSpans: st.passage_spans, bands: st.all_bands, typed: st.typed_spans, group: st.group, spec, fitOf: st.fit_of })
    if (row) resultRows.push(row)
    else console.log(`결과 표 건너뜀(${st.group}): ${why}`)
  }
  for (const st of stats) { delete st.all_bands; delete st.fit_of }
  console.log(JSON.stringify({ mode, kind: 'read', commit: COMMIT, order_id: order.id, spec: spec && { structure_req: spec.structure_req, genre_cells: spec.genre_cells ? [...spec.genre_cells] : null }, stats, skipped_missing_request: missing, skipped_not_loaded: notYet, added_rounds: added, progress, status, result_rows: resultRows }, null, 2))
  if (COMMIT && resultRows.length) {
    const { error } = await db.from('source_slot_order_result').upsert(resultRows, { onConflict: 'order_id,round' })
    if (error) throw new Error(`source_slot_order_result: ${error.message}`)
    console.log(`결과 표 ${resultRows.length}행 넣음(같은 라운드는 덮어씀)`)
  }
  if (COMMIT) {
    if (!added) console.log('새 라운드 없음 — 쓰지 않았다')
    else {
      await setStatus(order.id, status, progress, status === 'running' ? null : { finished_by: 'order-run', done: progress.done, target: order.target_count })
      const after = (await orders()).find((o) => o.id === order.id)
      console.log(`넣음 — DB 상태 ${after?.status}(멈춤 규칙은 DB 가 강제)`)
    }
  } else console.log('미리보기 — 쓰지 않았다(쓰려면 --commit)')
}
