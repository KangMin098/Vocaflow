// scripts/source-order/order-run.mjs
//
// 원천 자리 주문 집행(3단계) — source_slot_order 의 write 주문을 옛 작업 E 집필 길(_h/write · e8-*)과 잇는다.
//   ① --start  : write · queued 주문 하나(--id <uuid> 또는 --next)를 집어 집필 요청 파일을 만들고 running 으로 바꾼다.
//               요청 파일 scripts/source-order/work/<무리>/WRITE_REQUEST.json = { order_id, group, band, level(H1|H2|H3|M2), target_type, count, stop_rule }
//               집필(씨앗 → 설계 → 집필 → 되읽기)은 에이전트/Codex 몫이다: e8-orders-r* · e8-continue 에 level · target_type · count 를 넘긴다.
//   ② --import : 집필 결과(_h/write/out/<무리>/E8_RESULT.json)를 라운드로 더해 progress { done, rounds:[{group, planned, passed, pass_rate}] } 를
//               admin_set_source_slot_order_status 로 넣는다. 상태 = 멈춤 규칙(DB 가 강제) > done ≥ target_count → done > running.
// 기본은 미리보기(--dry-run) — 쓰려면 --commit. 재실행 안전: 요청 파일은 같은 주문 → 같은 내용 · 이미 넣은 무리는 다시 세지 않는다.
// DB 는 서비스 역할(기존 로더 _bank.mjs serviceDb)로 RPC 만 부른다. 이 worktree 에 .env.local 이 없으면 cwd 를 main-serving 으로:
//   cd D:/workspace/Vocaflow-main-serving
//   pnpm dlx tsx D:/workspace/Vocaflow-source-admin/scripts/source-order/order-run.mjs --start --next [--commit]
//   pnpm dlx tsx D:/workspace/Vocaflow-source-admin/scripts/source-order/order-run.mjs --import --id <uuid> --group <e8 무리>[,<무리>…] [--commit]

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { arg, flag, serviceDb, writeJson } from '../textbook/_bank.mjs'
import { buildWriteRequest, mergeRounds, nextStatus, pickOrder } from './_order.mjs'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const E_OUT = arg('e-out') ?? 'D:/workspace/vocaflow-csat-redesign-20261114/_h/write/out'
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
  const pick = pickOrder(await orders(), { id: arg('id'), next: flag('next') })
  if (pick.error) { console.error(`고를 주문 없음: ${pick.error}`); process.exit(pick.error === 'no_queued_write' ? 0 : 2) }
  const req = buildWriteRequest(pick.order)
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
  if (order.kind !== 'write' || !['running', 'queued'].includes(order.status)) { console.error(`집행 중인 write 주문이 아니다(${order.kind}/${order.status})`); process.exit(2) }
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
