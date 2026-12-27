// 읽기 전용 모의: 내일 한도 날의 pickToday 차례(front 있음/없음) 비교. 아무것도 쓰지 않는다.
import fs from 'node:fs'
const Q = 'file:///D:/workspace/Vocaflow-main-serving/scripts/kids/voice/queue/'
const { pickToday, emptyQueue } = await import(Q + 'queue.mjs')
const { bookOrderComparator, bookOrderProblem, itemRank } = await import(Q + 'book-order.mjs')
const { bookLane } = await import(Q + 'batch.mjs')
const { loadConfig } = await import(Q + 'config.mjs')
const dir = 'D:/workspace/Vocaflow-main-serving/scripts/kids/voice/queue/'
const q = JSON.parse(fs.readFileSync(dir + 'queue.json', 'utf8'))
const bo = JSON.parse(fs.readFileSync(process.argv[2] ?? dir + 'book-order.json', 'utf8'))
const front = process.argv[3] ? JSON.parse(process.argv[3]) : null
const { cfg } = loadConfig()
const key = '2026-12-26'
const pick = (o) => pickToday(q, key, cfg, bookOrderComparator(o), { share: o.share_lanes === true, skip: (it) => !!it.book_id && bookLane(q, it.book_id) === 'batch' }).filter((i) => i.approved === true)
const before = pick({ ...bo, front: undefined })
const afterOrder = front ? { ...bo, front } : bo
console.log('problem:', bookOrderProblem(afterOrder), '· front:', JSON.stringify(afterOrder.front ?? null))
const after = pick(afterOrder)
const line = (i, n) => `#${n + 1} ${i.lane} ${i.id} rank=${itemRank(i, afterOrder)} book=${i.book_id ?? '-'} ${i.segments.map((s) => s.id).join(',').slice(0, 110)}`
console.log(`budget ${JSON.stringify(cfg.budget)} · share ${bo.share_lanes} · picked before ${before.length} · after ${after.length}`)
for (const lane of ['fix', 'production', 'test']) {
  const b = before.filter((i) => i.lane === lane).map((i) => i.id), a = after.filter((i) => i.lane === lane).map((i) => i.id)
  console.log(`${lane}: before ${b.length} · after ${a.length} · same list ${JSON.stringify(b) === JSON.stringify(a)}`)
}
const pb = before.filter((i) => i.lane === 'production').map((i) => i.id), pa = after.filter((i) => i.lane === 'production').map((i) => i.id)
console.log('production order identical:', JSON.stringify(pb) === JSON.stringify(pa))
console.log('dropped from fix (pushed to later day):', before.filter((i) => i.lane === 'fix' && !after.includes(i)).map((i) => i.id).join(' ') || '없음')
console.log('\n== 내일 보낼 차례(after) 처음 15 ==')
after.slice(0, 15).forEach((i, n) => console.log(line(i, n)))
console.log('\n== fix 길 처음 10 ==')
after.filter((i) => i.lane === 'fix').slice(0, 10).forEach((i, n) => console.log(line(i, n)))
console.log('\n== production 길 처음 12 ==')
after.filter((i) => i.lane === 'production').slice(0, 12).forEach((i, n) => console.log(line(i, n)))
// 전체 대기 중 front 7 자리
const cmpA = bookOrderComparator(afterOrder)
const srt = q.items.filter((i) => i.state === 'queued').sort((a, b) => cmpA(a, b) || a.priority - b.priority || (a.added ?? '').localeCompare(b.added ?? '') || a.id.localeCompare(b.id))
const all = cmpA.reorder ? cmpA.reorder(srt) : srt
const fixAll = all.filter((i) => i.lane === 'fix')
console.log('\nfront 조각의 고침 길 전체 대기 차례 자리(대기 고침 ' + fixAll.length + '건 중):', (afterOrder.front ?? []).map((f) => f.split('/').pop() + '→#' + (fixAll.findIndex((i) => i.segments.some((s) => s.id === f)) + 1)).join(' '))
const { runOrder } = await import(Q + 'cli.mjs')
const ro = await runOrder(null)
const real = pickToday(q, key, cfg, ro.order, { share: ro.share, skip: (it) => !!it.book_id && bookLane(q, it.book_id) === 'batch' }).filter((i) => i.approved === true)
console.log(`\ncli runOrder(실제 book-order.json): ${ro.orderLabel} · share ${ro.share} · retryMax ${ro.retryMax} · reorder ${typeof ro.order.reorder} · 처음 7 = ${real.slice(0, 7).map((i) => i.id).join(' ')} · 위 after 와 같은가 ${JSON.stringify(real.map((i) => i.id)) === JSON.stringify(after.map((i) => i.id))}`)
