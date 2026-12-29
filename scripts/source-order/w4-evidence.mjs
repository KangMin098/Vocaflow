// scripts/source-order/w4-evidence.mjs
//
// W4 증거 확인(지시판 05:22) — 길(route)마다 주문 → 결과 → 자리표 반영까지 어디서 끊겼는지 읽기만 한다. DB 를 쓰지 않는다.
// 주문 source_slot_order(kind = write · read · …) · 결과 source_slot_order_result(route P1~P6) 를 묶어 kind 마다 주문 상태 · 결과 유무 · 넣은 수 · 통과 수를 센다.
//   자리표 반영을 직접 적는 칸은 없다 — 주문 행의 result(done · target · finished_by)만 있으면 「끝 표시」 로 센다(지어내지 않음).
// 실행(cwd = D:/workspace/projects/vocaflow/main): pnpm dlx tsx D:/workspace/projects/vocaflow/worktrees/Vocaflow-source-admin/scripts/source-order/w4-evidence.mjs
import { serviceDb } from '../textbook/_bank.mjs'

const db = await serviceDb()
const all = async (t, cols) => {
  const out = []
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db.from(t).select(cols).range(from, from + 999)
    if (error) throw new Error(`${t}: ${error.message}`)
    out.push(...data)
    if (data.length < 1000) break
  }
  return out
}
const orders = await all('source_slot_order', '*')
const results = await all('source_slot_order_result', 'order_id,round,route,inserted,passed')
console.log(JSON.stringify({ order_columns: Object.keys(orders[0] ?? {}) }))
const by = {}
for (const o of orders) {
  const r = o.kind ?? '?'
  const b = (by[r] ??= { orders: 0, status: {}, with_result: 0, inserted: 0, passed: 0 })
  b.orders++; if (o.result && Object.keys(o.result).length) { b.result_keys = [...new Set([...(b.result_keys ?? []), ...Object.keys(o.result)])]; b.with_order_result = (b.with_order_result ?? 0) + 1 }; (b.routes ??= {}); for (const x of results.filter((y) => y.order_id === o.id)) b.routes[x.route] = (b.routes[x.route] ?? 0) + 1
  b.status[o.status ?? '?'] = (b.status[o.status ?? '?'] ?? 0) + 1
  const rs = results.filter((x) => x.order_id === o.id)
  if (rs.length) b.with_result++
  for (const x of rs) { b.inserted += x.inserted ?? 0; b.passed += x.passed ?? 0 }
}
console.log(JSON.stringify({ orders: orders.length, results: results.length, by_route: by }, null, 1))
