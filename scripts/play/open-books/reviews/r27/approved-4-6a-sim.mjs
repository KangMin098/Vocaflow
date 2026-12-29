// scripts/play/open-books/reviews/r27/approved-4-6a-sim.mjs
// 27차 승인 4·6A 적용 뒤 읽기 전용 모의 — 적용 전 대기열(사본)과 지금 대기열을 같은 book-order 로 날마다 pickToday(실제 run 과 같은 차례 · 배치 길 책 건너뜀 · 승인만).
// 보호 대상 = 섬 2·3 요청(차례 2500~2699 · 이야기 벌 12500~12699) + book-order front 7 조각이 든 요청. 각 보호 요청이 「적용 뒤」에도 같은 날(또는 더 이르게) 뽑히는지 증명한다.
// 가장 좋은 경우 모의(뽑힌 요청 = 그날 done · 실패 되돌림·429·새 요청 없음). 아무것도 쓰지 않는다.
// 실행: node approved-4-6a-sim.mjs <적용 전 queue.json 사본> [날 수=2]
import fs from 'node:fs'
const QD = 'D:/workspace/Vocaflow-main-serving/scripts/kids/voice/queue/'
const Q = 'file:///' + QD
const { pickToday } = await import(Q + 'queue.mjs')
const { bookOrderComparator, itemRank, frontIndex } = await import(Q + 'book-order.mjs')
const { bookLane } = await import(Q + 'batch.mjs')
const { loadConfig } = await import(Q + 'config.mjs')
const { cfg } = loadConfig()
const read = (f) => JSON.parse(fs.readFileSync(f, 'utf8'))
const before = read(process.argv[2]), after = read(QD + 'queue.json'), bo = read(QD + 'book-order.json')
const nDays = Number(process.argv[3] ?? 2)
const days = Array.from({ length: nDays }, (_, i) => { const d = new Date('2026-12-26T00:00:00Z'); d.setUTCDate(d.getUTCDate() + i); return d.toISOString().slice(0, 10) })
const isl = (r) => (r >= 2500 && r < 2700) || (r >= 12500 && r < 12700)
const isProtected = (it) => isl(itemRank(it, bo)) || frontIndex(it, bo) >= 0

function simulate(q0) {
  const q = structuredClone(q0)
  const pickedOn = new Map(), seq = new Map()
  for (const d of days) {
    const picks = pickToday(q, d, cfg, bookOrderComparator(bo), { share: bo.share_lanes === true, skip: (it) => !!it.book_id && bookLane(q, it.book_id) === 'batch' }).filter((i) => i.approved === true)
    picks.forEach((it, n) => { pickedOn.set(it.id, d); seq.set(it.id, n + 1); it.state = 'done' })
    const dd = (q.days[d] ??= { tts_calls: { production: 0, fix: 0, test: 0 }, listen_calls: 0, stopped: null, made_seconds: 0, passed: 0, failed: 0, group_calls: {} })
    for (const it of picks) { dd.tts_calls[it.lane]++; dd.group_calls[it.group] = (dd.group_calls[it.group] ?? 0) + 1 }
  }
  return { pickedOn, seq }
}
const B = simulate(before), A = simulate(after)
const beforeIds = new Set(before.items.map((i) => i.id))
const newItems = after.items.filter((i) => !beforeIds.has(i.id))
const prot = before.items.filter((i) => i.state === 'queued' && i.approved === true && isProtected(i))
const rows = prot.map((i) => ({ id: i.id, lane: i.lane, rank: itemRank(i, bo), front: frontIndex(i, bo), before: B.pickedOn.get(i.id) ?? null, after: A.pickedOn.get(i.id) ?? null }))
const displaced = rows.filter((r) => r.before && (!r.after || r.after > r.before))
const out = []
const log = (s) => { out.push(s); console.log(s) }
log(`모의 날 ${days.join(', ')} · 하루 몫 ${JSON.stringify(cfg.budget)} · 낱말 하루 ${cfg.word_daily_max} · share ${bo.share_lanes} · book-order ${bo.sha?.slice(0, 12)} · front ${bo.front?.length ?? 0}`)
for (const d of days) {
  const cnt = (S) => [...S.pickedOn.values()].filter((x) => x === d).length
  log(`${d}: 뽑힘 적용 전 ${cnt(B)} · 적용 뒤 ${cnt(A)} · 그날 보호 요청 전 ${rows.filter((r) => r.before === d).length} / 뒤 ${rows.filter((r) => r.after === d).length} · 새 요청 뽑힘 ${newItems.filter((i) => A.pickedOn.get(i.id) === d).length}`)
}
log(`보호 요청(대기·승인) ${prot.length} — 섬 2·3 ${rows.filter((r) => isl(r.rank)).length} · front 든 요청 ${rows.filter((r) => r.front >= 0).length}`)
log(`front 7: ${rows.filter((r) => r.front >= 0).sort((a, b) => a.front - b.front).map((r) => `${r.id}(${r.lane}) 전 ${r.before}#${B.seq.get(r.id)} 뒤 ${r.after}#${A.seq.get(r.id)}`).join(' · ')}`)
log(`밀린 보호 요청: ${displaced.length ? displaced.map((r) => `${r.id} ${r.before}→${r.after}`).join(' ') : '없음'}`)
const minNewRank = Math.min(...newItems.map((i) => itemRank(i, bo)))
const maxProtRank = Math.max(...rows.filter((r) => isl(r.rank) && r.rank < 10000).map((r) => r.rank))
log(`새 요청 ${newItems.length}(조각 ${newItems.reduce((a, i) => a + i.segments.length, 0)}) · 가장 앞 차례 ${minNewRank} · 섬 2·3 또렷한 벌 가장 뒤 차례 ${maxProtRank} · 새 요청이 front 에 든 것 ${newItems.filter((i) => frontIndex(i, bo) >= 0).length}`)
for (const id of ['1a8e830ca7d2b4e4']) log(`승인 4 요청 ${id}: 차례 ${itemRank(after.items.find((i) => i.id === id), bo)} · 모의 기간 안 뽑힘 ${A.pickedOn.get(id) ?? '없음(기간 뒤)'}`)
const pushedOthers = [...B.pickedOn].filter(([id, d]) => { const a = A.pickedOn.get(id); return !a || a > d }).map(([id]) => id)
log(`보호 밖 요청 중 적용 뒤 밀린 것 ${pushedOthers.length}${pushedOthers.length ? ` (첫 5 ${pushedOthers.slice(0, 5).map((id) => `${id} r${itemRank(before.items.find((i) => i.id === id), bo)}`).join(' ')})` : ''}`)
log(`판정: ${displaced.length === 0 && rows.every((r) => !r.before || r.after) ? 'PASS — 섬 2·3 · front 7 의 날이 그대로(밀린 것 0)' : 'FAIL'}`)
if (process.argv.includes('--json')) console.log(JSON.stringify({ rows }))
