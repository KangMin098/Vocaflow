// 섬 2·3 이야기 57편 — 책마다 필요한 문장 열쇠(clear·story)가 다 갖춰지는 날 어림(읽기만). 사용: node finish-est2.mjs <시작 날>
import fs from 'node:fs'
const Q = 'D:/workspace/Vocaflow-main-serving/scripts/kids/voice/queue/'
const cli = await import('file:///' + Q + 'cli.mjs'); const { loadConfig } = await import('file:///' + Q + 'config.mjs')
const { bookOrderComparator } = await import('file:///' + Q + 'book-order.mjs')
const { cfg } = loadConfig()
const ledger = JSON.parse(fs.readFileSync(Q + 'ledger.json', 'utf8')); const q = JSON.parse(fs.readFileSync(Q + 'queue.json', 'utf8'))
const order = JSON.parse(fs.readFileSync(Q + 'book-order.json', 'utf8')); const cmp = bookOrderComparator(order)
const dirs = cli.publishDirections([]); const keysOf = cli.directionKeys(cfg)
const start = process.argv[2]
const addDays = (k, n) => { const d = new Date(`${k}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10) }
const sentProd = q.items.filter((i) => i.lane === 'production' && ['done', 'fix', 'split'].includes(i.state)).length
const r = q.items.filter((i) => i.lane === 'fix').length / sentProd
const queued = q.items.filter((i) => i.state === 'queued' && i.lane !== 'test').sort((a, b) => cmp(a, b) || a.priority - b.priority || (a.added ?? '').localeCompare(b.added ?? '') || a.id.localeCompare(b.id))
const PER_DAY = 90
const books = Object.entries(order.ranks).filter(([, v]) => v >= 2500 && v < 2700)
function sim(mult) {
  const keyDay = new Map(); let cum = 0
  for (const it of queued) { cum += mult; const k = addDays(start, Math.ceil(cum / PER_DAY) - 1); for (const s of it.segments) if (s.key && !keyDay.has(s.key)) keyDay.set(s.key, k) }
  const res = {}
  for (const [b, rank] of books) {
    const d = dirs.find((x) => x.book_id === b); const m = keysOf(d)
    const out = { clear: '이미', story: '이미', orphan: 0 }
    for (const s of d.sentences.filter((s) => !s.refrain_of)) for (const set of ['clear', 'story']) {
      const key = m.get(s.id)?.[set]; if (!key || ledger.clips[key]) continue
      const day = keyDay.get(key); if (!day) { out.orphan++; continue }
      if (out[set] === '이미' || day > out[set]) out[set] = day
    }
    res[b] = { rank, isl: rank < 2600 ? 2 : 3, ...out }
  }
  return res
}
const A = sim(1), B = sim(1 + r)
const tally = (res, isl, set) => { const t = {}; for (const x of Object.values(res)) if (x.isl === isl) t[x[set]] = (t[x[set]] || 0) + 1; return Object.fromEntries(Object.entries(t).sort()) }
console.log(JSON.stringify({ start, queued: queued.length, fix_ratio: +r.toFixed(3) }))
for (const isl of [2, 3]) for (const set of ['clear', 'story']) console.log(`섬${isl} ${set} 실패없음`, JSON.stringify(tally(A, isl, set)), '· 실측고침', JSON.stringify(tally(B, isl, set)))
const orph = Object.entries(B).filter(([, x]) => x.orphan); console.log('대기열에 없는 빠진 문장 있는 책', orph.length, JSON.stringify(orph.map(([b, x]) => [b.slice(0, 8), x.orphan])))
let cum = 0, late = 0, lateStory = 0; const own = new Set(books.map(([b]) => b))
for (const it of queued) { cum += 1 + r; const k = addDays(start, Math.ceil(cum / PER_DAY) - 1); if (k > '2026-12-31') { late++; if (it.segments.some((s) => own.has(s.book_id))) lateStory++ } }
console.log('12-31 넘는 요청(실측고침): 전체', late, '· 섬2·3 책 조각 든 것', lateStory, '· 마지막 날', addDays(start, Math.ceil(cum / PER_DAY) - 1))
fs.writeFileSync(new URL('./finish-est2.json', import.meta.url), JSON.stringify({ A, B }, null, 1))
