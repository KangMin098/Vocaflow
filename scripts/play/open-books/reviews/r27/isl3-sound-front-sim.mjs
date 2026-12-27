// scripts/play/open-books/reviews/r27/isl3-sound-front-sim.mjs — 같은 폴더의 out.json(위 모의 출력)을 읽는다.
// 읽기만: front 끝(7 고침 뒤)에 낱말 요청 id 를 붙인 메모리 차례로 같은 모의.
import fs from 'node:fs'
const D = 'D:/workspace/Vocaflow-main-serving/scripts/kids/voice/queue'
const { pickToday } = await import(`file:///${D}/queue.mjs`)
const { loadConfig } = await import(`file:///${D}/config.mjs`)
const { bookLane } = await import(`file:///${D}/batch.mjs`)
const { bookOrderComparator } = await import(`file:///${D}/book-order.mjs`)
const plan = JSON.parse(fs.readFileSync('out.json', 'utf8'))
const q = JSON.parse(fs.readFileSync(`${D}/queue.json`, 'utf8'))
const bo = JSON.parse(fs.readFileSync(`${D}/book-order.json`, 'utf8'))
const { cfg } = loadConfig()
const run = (withFront) => {
  const o = withFront ? { ...bo, front: [...bo.front, ...plan.requests.map((r) => 'fake-' + r.id)] } : bo
  const order = bookOrderComparator(o)
  const copy = structuredClone(q)
  const segs = plan.segments.map((s, i) => ({ n: i + 1, ...s }))
  copy.items.push({ ...plan.requests[0], segments: segs, group: 'word', id: 'fake-' + plan.requests[0].id, state: 'queued', tries: 0, added: plan.made, history: [], approved: true })
  const dayOf = {}
  for (const key of ['2026-12-26', '2026-12-27', '2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03', '2027-01-04']) {
    const picked = pickToday(copy, key, cfg, order, { share: bo.share_lanes === true, skip: (it) => !!it.book_id && bookLane(copy, it.book_id) === 'batch' }).filter((i) => i.approved === true)
    for (const i of picked) { dayOf[i.id] = key; i.state = 'sent' }
  }
  return dayOf
}
const a = run(false), b = run(true)
const moved = Object.keys({ ...a, ...b }).filter((id) => a[id] !== b[id]).map((id) => ({ id, without: a[id] ?? null, with: b[id] ?? null, group: q.items.find((i) => i.id === id)?.group ?? 'fake' }))
console.log(JSON.stringify({ fake_without: a['fake-' + plan.requests[0].id], fake_with: b['fake-' + plan.requests[0].id], moved }, null, 0))
