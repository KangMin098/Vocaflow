// scripts/play/open-books/reviews/r27/band-da-ra-refill-plan.mjs
// 27차-5 후속 — 「구간 다·라 옆칸 문장 다시 넣기 + 배치 길 책 처리 + blocked 2권」 승인 항목용 계획(쓰기 0).
// 범위 = 17차 쓰기로 꾸러미가 선 다·라 59권(r17 build-plan pass · Sister gdl 판 71dac5c6 은 --skip 이라 뺌). 새 책 0 · 한국어 0 · 또렷한 벌만(다·라 이야기 벌 요청은 원래 없음).
//   A. 옆칸 다시 넣기: 대화형 길 책의 빠진 clear 문장 가운데 배치 클립이 옆칸(aside_batch)에 있고 대기 중 열쇠가 아닌 것 → 대화형 생산 길로(23차 isl23-to-interactive 와 같은 applyLanes 경로 · 옆으로 옮길 클립 0).
//   B. 배치 길 책: 빠진 문장이 배치 길 대기 항목에만 있음 → 대화형 몫을 쓰지 않는 batch-submit(그 책 항목만)을 권함 · 숫자만 낸다.
//   C. blocked 2권(Let's Play Cricket · Sister gdl 판): 18차 사용자 지시로 뺀 책 → 다시 넣지 않음.
//   D. 꾸러미 없는 다·라 20권: 대기 중 요청 수만 센다(그대로 두면 몫을 씀 — 따로 결정).
//   E. 차례 표 keys 어긋남: 섬 2 My Aunt and Her Album p03s1 「I ask.」 열쇠가 keys 에서 4098(Annoying mosquito 차례) → 2502 로 고치는 안(쓰기 0).
// 실행: node band-da-ra-refill-plan.mjs --snap <사본 폴더>            → band-da-ra-refill-plan.json(계획 sha = plan 배열 JSON 의 sha256)
//       node band-da-ra-refill-plan.mjs --commit --confirm-sha <sha>  → (승인 뒤에만) 실제 대기열·장부에 A 적용(잠금 안 · 다시 셈해 sha 같을 때만). 이 세션에서는 돌리지 않음.
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'
const HERE = path.dirname(fileURLToPath(import.meta.url))
const QD = 'D:/workspace/Vocaflow-main-serving/scripts/kids/voice/queue/'
const Q = 'file:///' + QD
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d }
const commit = process.argv.includes('--commit'), confirm = arg('--confirm-sha', null)
const SNAP = commit ? QD : arg('--snap', QD)
const { applyLanes, bookLane } = await import(Q + 'batch.mjs')
const { retryIds, QUEUE_FILE, LEDGER_FILE, readJsonFile, writeJsonFile, enqueue } = await import(Q + 'queue.mjs')
const { assemble } = await import(Q + 'assemble.mjs')
const { acquireLock } = await import(Q + 'lock.mjs')
const { loadConfig } = await import(Q + 'config.mjs')
const { selectSentenceClips } = await import(Q + 'publish.mjs')
const { itemRank } = await import(Q + 'book-order.mjs')
const cli = await import(Q + 'cli.mjs')
const sha = (x) => crypto.createHash('sha256').update(x).digest('hex')
const readF = (f) => { const buf = fs.readFileSync(path.join(SNAP, f)); return { json: JSON.parse(buf.toString('utf8')), sha: sha(buf) } }
const lock = commit ? acquireLock() : { ok: true, release() {} }
if (!lock.ok) { console.error('다른 run', JSON.stringify(lock.holder)); process.exit(5) }
try {
  const { cfg } = loadConfig()
  const Qf = readF('queue.json'), Lf = readF('ledger.json'), Of = readF('book-order.json')
  const q = Qf.json, ledger = Lf.json, order = Of.json
  const r17 = JSON.parse(fs.readFileSync(path.join(HERE, '../r17/build-plan.json'), 'utf8'))
  const SKIP = new Set(['71dac5c6-23dc-4126-a4e8-5d77601dc618'])
  const bundled = new Set(r17.rows.filter((r) => r.pass && !SKIP.has(r.bookId)).map((r) => r.bookId))
  const dirs = cli.publishDirections([]), keysOf = cli.directionKeys(cfg)
  const band = (r) => (r >= 2700 && r < 2800 ? 'da' : r >= 2800 && r < 2900 ? 'ra' : null)
  const books = Object.entries(order.ranks).filter(([, r]) => band(r)).sort((a, b) => a[1] - b[1])
  const live = new Set(q.items.filter((i) => i.state === 'queued' || i.state === 'sent').flatMap((i) => i.segments.map((s) => s.key)))
  const batchQueued = new Set(q.items.filter((i) => i.state === 'queued' && i.book_id && bookLane(q, i.book_id) === 'batch').flatMap((i) => i.segments.map((s) => s.key)))
  const segOf = new Map()
  for (const it of q.items) for (const s of it.segments ?? []) if (s.key && !segOf.has(s.key)) segOf.set(s.key, s)
  const plan = [], batchBooks = [], blockedBooks = [], unbundled = [], other = []
  for (const [bid, rank] of books) {
    const d = dirs.find((x) => x.book_id === bid)
    const km = keysOf(d)
    const sel = selectSentenceClips(ledger, q, d, { keys: km })
    const miss = d.sentences.filter((s) => !s.refrain_of && !sel.clips.get(s.id)?.clear).map((s) => ({ sid: s.id, key: km.get(s.id)?.clear, text: s.text }))
    const lane = bookLane(q, bid)
    const queuedReq = q.items.filter((i) => i.state === 'queued' && i.book_id === bid)
    const base = { book_id: bid, title: d.title, band: band(rank), rank, lane, sentences: d.sentences.filter((s) => !s.refrain_of).length, missing: miss.length }
    if (q.items.some((i) => i.state === 'blocked' && i.book_id === bid)) { blockedBooks.push({ ...base, blocked_requests: q.items.filter((i) => i.state === 'blocked' && i.book_id === bid).map((i) => i.id), why: q.items.find((i) => i.state === 'blocked' && i.book_id === bid).history.find((h) => h.event === 'blocked')?.note ?? null }); continue }
    if (!bundled.has(bid)) { unbundled.push({ ...base, r17_why: r17.rows.find((r) => r.bookId === bid)?.why ?? null, queued_requests: queuedReq.length, queued_segments: queuedReq.reduce((a, i) => a + i.segments.length, 0), queued_ids: queuedReq.map((i) => i.id) }); continue }
    const aside = miss.filter((m) => !live.has(m.key) && ledger.aside_batch?.[m.key] && segOf.has(m.key))
    const bOnly = miss.filter((m) => !live.has(m.key) || batchQueued.has(m.key)).filter((m) => batchQueued.has(m.key))
    const rest = miss.filter((m) => !live.has(m.key) && !aside.includes(m))
    if (lane === 'batch') batchBooks.push({ ...base, batch_queued_requests: queuedReq.map((i) => i.id), batch_only_sentences: bOnly.length })
    else if (aside.length) {
      const prev = q.book_lanes?.[bid] ?? {}
      plan.push({ book_id: bid, title: d.title, from: prev.lane ?? null, lane: 'interactive', rate: prev.rate ?? null, p: prev.p ?? null, n: prev.n ?? null, aside_clips: [], aside_pages: [], requeue: aside.map((m) => m.key).sort() })
    }
    if (rest.length) other.push({ ...base, sentences_not_anywhere: rest.map((m) => ({ sid: m.sid, text: m.text, in_ledger: !!ledger.clips[m.key], aside_meaning: !!ledger.aside_meaning?.[m.key] })) })
  }
  const planSha = sha(JSON.stringify(plan))
  // 넣을 요청 id(되돌리기 목록) — applyLanes 와 같은 assemble → retryIds 로 미리 셈(대기열 사본에서)
  const qCopy = structuredClone(q)
  const reqs = []
  for (const row of plan) { const segs = row.requeue.map((k) => { const { n, ...s } = segOf.get(k); return { ...s, lane: 'production' } }); for (const r of retryIds(qCopy, assemble(segs, cfg))) { qCopy.items.push({ id: r.id, segments: [] }); reqs.push({ id: r.id, book_id: row.book_id, lane: r.lane, priority: r.priority, segments: r.segments.length, rank: itemRank(r, order) }) } }
  // E. keys 어긋남(섬 2·3 대상 문장의 열쇠가 다른 책 요청에 들어 있고 keys 차례가 그 책보다 뒤)
  const keyFix = []
  for (const [bid, rank] of Object.entries(order.ranks).filter(([, r]) => r >= 2500 && r < 2700)) {
    const d = dirs.find((x) => x.book_id === bid); if (!d) continue
    const km = keysOf(d), sel = selectSentenceClips(ledger, q, d, { keys: km })
    for (const s of d.sentences.filter((s) => !s.refrain_of && !sel.clips.get(s.id)?.clear)) {
      const k = km.get(s.id)?.clear
      const holders = q.items.filter((i) => i.state === 'queued' && i.segments.some((g) => g.key === k))
      for (const h of holders) { const hr = itemRank(h, order); if (hr > rank) keyFix.push({ book_id: bid, title: d.title, sentence: s.id, text: s.text, key: k, keys_rank_now: order.keys?.[k] ?? null, holder: h.id, holder_title: h.title, holder_rank: hr, proposed_keys_rank: rank }) }
    }
  }
  const summary = {
    snapshot: { queue_sha256: Qf.sha, ledger_sha256: Lf.sha, book_order_sha256: Of.sha, book_order_sha_field: order.sha ?? null },
    scope: { bundled_books: bundled.size, rule: 'r17 build-plan pass 60 − Sister gdl 판(--skip) = 59 · 새 책 0 · 또렷한 벌만 · 한국어 0' },
    A_requeue: { books: plan.length, sentences: plan.reduce((a, r) => a + r.requeue.length, 0), requests: reqs.length, by_band: Object.fromEntries(['da', 'ra'].map((b) => [b, { books: plan.filter((r) => band(order.ranks[r.book_id]) === b).length, sentences: plan.filter((r) => band(order.ranks[r.book_id]) === b).reduce((a, r) => a + r.requeue.length, 0), requests: reqs.filter((x) => band(order.ranks[x.book_id]) === b).length }])), lane: 'production', priority: 1, order: 'book-order 그대로(front 없음)', plan_sha256: planSha },
    B_batch_lane: { books: batchBooks.length, queued_requests: batchBooks.reduce((a, b) => a + b.batch_queued_requests.length, 0), batch_only_sentences: batchBooks.reduce((a, b) => a + b.batch_only_sentences, 0), all_batch_lane_queued_requests: q.items.filter((i) => i.state === 'queued' && i.book_id && bookLane(q, i.book_id) === 'batch').length },
    C_blocked: blockedBooks.map((b) => ({ title: b.title, book_id: b.book_id, requests: b.blocked_requests.length, why: b.why })),
    D_unbundled: { books: unbundled.length, queued_requests: unbundled.reduce((a, b) => a + b.queued_requests, 0), queued_segments: unbundled.reduce((a, b) => a + b.queued_segments, 0) },
    other_missing: other.map((o) => ({ title: o.title, n: o.sentences_not_anywhere.length })),
    E_keys_fix: keyFix,
  }
  const out = { made_at: new Date().toISOString(), summary, plan, rollback_request_ids: reqs.map((r) => r.id), requests: reqs, batch_books: batchBooks, blocked_books: blockedBooks, unbundled_books: unbundled, other_missing: other }
  if (!commit) {
    fs.writeFileSync(path.join(HERE, 'band-da-ra-refill-plan.json'), JSON.stringify(out, null, 1))
    console.log(JSON.stringify(summary, null, 1))
  } else {
    if (confirm !== planSha) throw new Error('sha 다름 ' + planSha)
    const at = new Date().toISOString()
    const res = applyLanes(q, ledger, plan, cfg, { at, assembleFn: assemble, enqueueFn: enqueue, retryFn: retryIds })
    for (const r of plan) q.book_lanes[r.book_id].scope = 'dara_refill_27'
    writeJsonFile(QUEUE_FILE, q); writeJsonFile(LEDGER_FILE, ledger)
    const q2 = readJsonFile(QUEUE_FILE, null)
    console.log(JSON.stringify({ ...res, verified: reqs.every((r) => q2.items.some((i) => i.id === r.id && i.state === 'queued' && i.approved === true)) }))
  }
} finally { lock.release() }
