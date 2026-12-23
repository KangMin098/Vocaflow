// scripts/play/open-books/order-r10.mjs
// 열리는 책 10차(2026-12-23 사용자 지시) — 「책을 끝내는 순서」 대기열 다시 매기기 계획 + 12-24~12-31 어림.
//   ① 책 차례: 유닛 1~5(유닛 번호) → 구간 가(남은 또렷한 문장 적은 책부터) → 유닛 6 이후(유닛 번호) → 책 없는 조각(낱말·이끎·수) → 그 밖 책(남은 적은 책부터) → 이야기 벌
//      다른 책 요청에 든 같은 열쇠 문장은 그 문장을 기다리는 책의 차례로 앞당긴다(keys). 생산·고침 몫 한 줄 · 실패 문장 같은 날 다시(하루 2회).
//   ② 끼어 있던 문장 다시 넣기: 고침에서 또 실패해 같은 id 로 버려진 조각(장부 클립 없음 · 대기 요청 없음)을 고침 요청으로(시도 번호 id).
//   ③ 어림: 오늘(12-23) 판정 통과율로 몬테카를로 — 날마다 낭독이 다 찬 관문 후보 책 수(누적) · 12-31 까지 못 끝내는 책.
// 기본은 계획만(쓰기 0) → <out>/book-order.json · requeue.json · forecast.json · plan.json(sha).
// 쓰기: --commit --confirm-sha <sha> --backup <파일> — 대기열 잠금을 잡고 queue.json 앞 모습을 보관한 뒤 book-order.json 을 대기열 옆에 쓰고 ②를 넣는다.
//   node scripts/play/open-books/order-r10.mjs --queue <main>/scripts/kids/voice/queue --stock <band-stock.json> --cands <관문 후보 id 파일> --out <dir> [--runs 300]
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

const args = process.argv.slice(2)
const val = (n) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : undefined }
const queueDir = val('queue'), stockFile = val('stock'), candsFile = val('cands'), outDir = val('out')
if (!queueDir || !stockFile || !candsFile || !outDir) throw new Error('--queue --stock --cands --out 필요')
const RUNS = Number(val('runs') ?? 300)
const HERE = path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1'))
const ROOT = path.resolve(HERE, '../../..')
const MAIN = path.resolve(queueDir, '../../../..')
const imp = (f) => import(pathToFileURL(path.join(queueDir, f)).href)
const { loadConfig } = await imp('config.mjs')
const { segmentKey } = await imp('assemble.mjs')
const { narrationTargets } = await imp('targets.mjs')
const { publishDirections } = await imp('cli.mjs')
const { bookOrderComparator, bookOrderProblem } = await imp('book-order.mjs')
const { pickToday, enqueueFixes, retryIds, budgetLane, LANES, day, recordCall, canSend, remaining } = await imp('queue.mjs')
const { assemble } = await imp('assemble.mjs')
const rd = (f) => JSON.parse(fs.readFileSync(f, 'utf8'))
const sha = (s) => crypto.createHash('sha256').update(s).digest('hex')
const { cfg } = loadConfig()

const queue = rd(path.join(queueDir, 'queue.json'))
const ledger = rd(path.join(queueDir, 'ledger.json'))
const stock = rd(stockFile)
const cands = fs.readFileSync(candsFile, 'utf8').trim().split(/\s+/)
const directions = publishDirections(rd(path.join(MAIN, 'apps/web/src/lib/play-content/narration-directions.json')).directions)
const dirOf = new Map(directions.map((d) => [d.book_id, d]))

// 유닛 번호(승인된 r8 insert.sql + 고정본)
const sqlText = fs.readFileSync(path.join(HERE, 'reviews/r8/plan/insert.sql'), 'utf8')
const idOf = new Map([...sqlText.matchAll(/\('([0-9a-f-]{36})'::uuid, 'manual', 'own-unitfit-([a-z0-9-]+)'/g)].map((m) => [`unit-fit-${m[2]}`, m[1]]))
const unitOf = new Map(rd(path.join(ROOT, 'scripts/play/own-stories/unit-fit-passed-20261223.json')).stories.map((s) => [idOf.get(s.id), s.unitNo]))
if (unitOf.size !== 31 || unitOf.has(undefined)) throw new Error(`유닛 책 짝 ${unitOf.size}/31`)
const ga = new Set(stock.bookBands.filter((b) => b.bands.includes('ga')).map((b) => b.bookId))
const titleOf = new Map(stock.bookBands.map((b) => [b.bookId, b.title]))

// ---------- 최신 시도(publish.mjs latestBySegment 와 같게) ----------
function latestOf(items) {
  const out = new Map()
  for (const it of items) {
    if (it.state === 'queued' && !it.unverified && !(it.history ?? []).some((h) => h.event === 'sent')) continue
    if (it.state === 'blocked' || it.state === 'split') continue
    for (const s of it.segments ?? []) { const v = (it.verdicts ?? []).find((x) => x.id === s.id); out.set(s.id, { request: it.id, pass: it.state !== 'queued' && (v ? v.pass === true : it.state === 'done') }) }
  }
  return out
}
const goodClip = (c, latest) => { if (!c) return false; const l = latest.get(c.id); return !(l && (l.request !== c.request || !l.pass)) && /^[0-9a-f]{64}$/.test(c.sha256 ?? '') && c.seconds > 0 }

// 책의 또렷한 벌 문장 → 열쇠(연출표가 있으면 연출표 · 되풀이는 원 문장)
const keysByBook = new Map()
for (const d of directions) {
  const segs = narrationTargets([d], { model: cfg.model, perSegmentStyle: cfg.per_segment_style }).filter((s) => s.set === 'clear')
  const byS = new Map(segs.map((s) => [s.sentence, segmentKey(s)]))
  keysByBook.set(d.book_id, d.sentences.map((s) => ({ sid: s.id, src: s.refrain_of ?? s.id, key: byS.get(s.refrain_of ?? s.id) })))
}
// 연출표 없는 책: 대기열 조각으로
for (const it of queue.items) for (const s of it.segments ?? []) {
  if (!s.book_id || s.set !== 'clear' || s.group !== 'narration' || dirOf.has(s.book_id)) continue
  if (!keysByBook.has(s.book_id)) keysByBook.set(s.book_id, [])
  const l = keysByBook.get(s.book_id)
  if (!l.some((x) => x.sid === s.sentence)) l.push({ sid: s.sentence, src: s.sentence, key: s.key })
}
const byId = new Map()
for (const c of Object.values(ledger.clips)) for (const id of [c.id, ...(c.aliases ?? [])]) if (!byId.has(id)) byId.set(id, c)
function missingOf(book, have) { // have(key, id) → 통과 클립이 있나
  return (keysByBook.get(book) ?? []).filter((x) => !have(x.key, `narr/${book}/${x.src}-clear`))
}

// ---------- ② 끼어 있던 조각 ----------
const latest0 = latestOf(queue.items)
const queuedKeys = new Set(queue.items.filter((i) => i.state === 'queued' || i.state === 'sent').flatMap((i) => i.segments.map((s) => s.key)))
const stuck = new Map()
for (const it of queue.items) {
  if (it.state !== 'fix' && it.state !== 'failed') continue
  const failedIds = new Set(it.state === 'failed' || !it.verdicts ? it.segments.map((s) => s.id) : it.verdicts.filter((v) => !v.pass).map((v) => v.id))
  for (const s of it.segments) {
    if (!failedIds.has(s.id) || !s.key || queuedKeys.has(s.key) || stuck.has(s.key)) continue
    if (goodClip(ledger.clips[s.key], latest0)) continue
    // 그 뒤 다른 요청에서 통과했으면 빼기(같은 열쇠 다른 id 포함)
    if (s.book_id && goodClip(byId.get(s.id), latest0)) continue
    stuck.set(s.key, { ...s, from: it.id })
  }
}
const stuckSegs = [...stuck.values()]
const requeueReqs = retryIds(queue, assemble(stuckSegs.map(({ n, from, why, ...s }) => ({ ...s, lane: s.lane === 'test' ? 'test' : 'fix' })), cfg))

// ---------- ① 책 차례 ----------
const haveNow = (key, id) => goodClip(ledger.clips[key], latest0) || goodClip(byId.get(id), latest0)
const left = new Map([...keysByBook.keys()].map((b) => [b, missingOf(b, haveNow).length]))
const books = [...keysByBook.keys()].filter((b) => left.get(b) > 0)
const groupOf = (b) => { const u = unitOf.get(b); if (u != null && u <= 5) return 0; if (u == null && ga.has(b)) return 1; if (u != null) return 2; return 4 }
books.sort((a, b) => groupOf(a) - groupOf(b)
  || (groupOf(a) === 0 || groupOf(a) === 2 ? (unitOf.get(a) - unitOf.get(b)) : 0)
  || left.get(a) - left.get(b) || String(titleOf.get(a) ?? dirOf.get(a)?.title ?? '').localeCompare(String(titleOf.get(b) ?? dirOf.get(b)?.title ?? '')) || a.localeCompare(b))
const GROUP_BASE = [0, 1000, 2000, null, 4000]
const ranks = {}
books.forEach((b, i) => { ranks[b] = GROUP_BASE[groupOf(b)] + i })
const keys = {}
for (const b of books) for (const m of missingOf(b, haveNow)) if (m.key != null) keys[m.key] = Math.min(keys[m.key] ?? Infinity, ranks[b])
const orderBody = { version: 1, rule: 'finish-books-r10', made_at: '2026-12-23T15:00:00.000Z', ranks, keys, nonbook_rank: 3000, other_rank: 5000, story_offset: 10000, share_lanes: true, retry_same_day: 2,
  groups: { 'U1-5': 0, ga: 1000, 'U6+': 2000, nonbook: 3000, other: 4000, story: 10000 } }
const orderSha = sha(JSON.stringify(orderBody))
const bookOrder = { ...orderBody, sha: orderSha }
if (bookOrderProblem(bookOrder)) throw new Error(`차례 파일 모양: ${bookOrderProblem(bookOrder)}`)

// ---------- ③ 어림(몬테카를로) ----------
// 통과율: 12-22·12-23 판정에서 (종류, 길)별 조각 통과/전체 (자르기 실패 = 조각 전부 실패)
const rate = {}
for (const it of queue.items) {
  const sentDay = (it.history ?? []).find((h) => h.event === 'sent')?.day
  if (sentDay !== '2026-12-22' && sentDay !== '2026-12-23') continue
  if (!['done', 'fix'].includes(it.state)) continue
  it.segments.forEach((s, i) => {
    const k = `${s.kind}/${it.lane}`
    const r = (rate[k] ??= { pass: 0, all: 0 })
    r.all++
    if (it.verdicts?.[i]?.pass) r.pass++
  })
}
const pOf = (s, lane) => { const r = rate[`${s.kind}/${lane}`] ?? rate[`${s.kind}/production`]; return r && r.all >= 10 ? r.pass / r.all : 0.6 }
let seed = 20261224
const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648 }
const DAYS = ['2026-12-24', '2026-12-25', '2026-12-26', '2026-12-27', '2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31']
const cmp = bookOrderComparator(bookOrder)
const candSet = new Set(cands)
function simulate() {
  const q = structuredClone(queue)
  q.days = {}
  // ② 다시 넣기
  for (const r of requeueReqs) q.items.push({ ...structuredClone(r), state: 'queued', approved: true, tries: 0, added: 'r10', history: [] })
  const passed = new Set(Object.keys(ledger.clips).filter((k) => goodClip(ledger.clips[k], latest0)))
  const have = (key, id) => passed.has(key) || goodClip(byId.get(id), latest0)
  const doneDay = new Map()
  for (const b of cands) if (!missingOf(b, have).length) doneDay.set(b, 'now')
  const sentDays = []
  for (const dk of DAYS) {
    const todo = pickToday(q, dk, cfg, cmp, { share: true }).filter((i) => i.approved === true)
    const sentToday = new Map()
    let sent = 0
    for (let i = 0; i < todo.length; i++) {
      const item = todo[i]
      const lane = budgetLane(Object.fromEntries(LANES.map((l) => [l, remaining(q, dk, l, cfg)])), item.lane, true)
      if (!lane || !canSend(q, dk, lane, cfg, item.group)) continue
      recordCall(q, dk, lane, cfg, item.group); sent++
      item.history = [...(item.history ?? []), { event: 'sent', day: dk }]
      for (const s of item.segments) sentToday.set(s.key, (sentToday.get(s.key) ?? 0) + 1)
      const before = q.items.length
      const failed = []
      for (const s of item.segments) { if (rnd() < pOf(s, item.lane)) passed.add(s.key); else failed.push(s) }
      item.state = failed.length ? 'fix' : 'done'
      if (failed.length) {
        const n0 = q.items.length
        enqueueFixes(q, failed, cfg, dk)
        for (const it of q.items.slice(n0)) it.approved = true
      }
      const fresh = q.items.slice(before).filter((it) => it.state === 'queued' && it.segments.every((s) => (sentToday.get(s.key) ?? 0) < 2))
      if (fresh.length) todo.splice(i + 1, 0, ...fresh)
    }
    sentDays.push(sent)
    for (const b of cands) if (!doneDay.has(b) && !missingOf(b, have).length) doneDay.set(b, dk)
  }
  const queuedKeyCount = new Map()
  for (const it of q.items) if (it.state === 'queued') for (const k of new Set(it.segments.map((s) => s.key))) queuedKeyCount.set(k, (queuedKeyCount.get(k) ?? 0) + 1)
  const leftSent = new Map(), leftReq = new Map()
  for (const b of keysByBook.keys()) {
    const miss = missingOf(b, have)
    leftSent.set(b, miss.length)
    leftReq.set(b, miss.reduce((a, m) => a + (queuedKeyCount.get(m.key) ?? 0), 0))
  }
  return { doneDay, sentDays, leftReq, leftSent, queuedLeft: q.items.filter((it) => it.state === 'queued').length }
}
const runs = Array.from({ length: RUNS }, simulate)
const med = (xs) => { const s = [...xs].sort((a, b) => a - b); return s[Math.floor(s.length / 2)] }
const dayIdx = (d) => (d === 'now' ? -1 : d ? DAYS.indexOf(d) : 99)
const perBook = cands.map((b) => {
  const idx = runs.map((r) => dayIdx(r.doneDay.get(b)))
  const m = med(idx)
  return { book_id: b, title: titleOf.get(b) ?? dirOf.get(b)?.title ?? '?', unit: unitOf.get(b) ?? null, group: ['U1-5', 'ga', 'U6+', '', 'other'][groupOf(b)], left_now: missingOf(b, haveNow).length,
    median_day: m === -1 ? '2026-12-24(올리기만)' : m === 99 ? '12-31 뒤' : DAYS[m], p_by_1231: Math.round(idx.filter((x) => x !== 99).length / RUNS * 100),
    p_by_1224: Math.round(idx.filter((x) => x <= 0).length / RUNS * 100),
    left_requests_1231_median: med(runs.map((r) => r.leftReq.get(b))), left_sentences_1231_median: med(runs.map((r) => r.leftSent.get(b))) }
})
const cumulative = DAYS.map((d, i) => ({ day: d, open_median: med(runs.map((r) => cands.filter((b) => dayIdx(r.doneDay.get(b)) <= i).length)), sent_median: med(runs.map((r) => r.sentDays[i])) }))
// 모든 책(관문 후보 밖 포함): 12-31 까지 낭독이 다 차지 못하는 책(절반 넘는 시행에서)
const allBooks = [...keysByBook.keys()].filter((b) => missingOf(b, haveNow).length)
const notDoneAll = allBooks.map((b) => ({ book_id: b, title: titleOf.get(b) ?? dirOf.get(b)?.title ?? '?', candidate: candSet.has(b), group: ['U1-5', 'ga', 'U6+', '', 'other'][groupOf(b)], left_now: missingOf(b, haveNow).length,
  p_done_1231: Math.round(runs.filter((r) => r.leftSent.get(b) === 0).length / RUNS * 100), left_sentences_1231_median: med(runs.map((r) => r.leftSent.get(b))), left_requests_1231_median: med(runs.map((r) => r.leftReq.get(b))) }))
  .filter((x) => x.p_done_1231 < 50)
const forecast = { queued_left_1231_median: med(runs.map((r) => r.queuedLeft)), books_with_left_now: allBooks.length, not_done_1231_all_books: notDoneAll, runs: RUNS, rates: Object.fromEntries(Object.entries(rate).map(([k, v]) => [k, `${v.pass}/${v.all}`])), cumulative, books: perBook,
  not_by_1231: perBook.filter((b) => b.p_by_1231 < 50) }

const requeue = { segments: stuckSegs.length, requests: requeueReqs.length, by: stuckSegs.reduce((a, s) => { const k = `${s.group}/${s.set ?? s.kind}`; a[k] = (a[k] ?? 0) + 1; return a }, {}),
  items: requeueReqs.map((r) => ({ id: r.id, lane: r.lane, group: r.group, book_id: r.book_id ?? null, segments: r.segments.map((s) => s.id) })) }
const before = fs.readFileSync(path.join(queueDir, 'queue.json'))
const planBody = { round: '열리는 책 10차', book_order_sha: orderSha, requeue_ids: requeueReqs.map((r) => r.id).sort(), queue_before_sha256: sha(before), queued_before: queue.items.filter((i) => i.state === 'queued').length }
const planSha = sha(JSON.stringify(planBody))

if (!args.includes('--commit')) {
  fs.mkdirSync(outDir, { recursive: true })
  fs.writeFileSync(path.join(outDir, 'book-order.json'), JSON.stringify(bookOrder, null, 1) + '\n')
  fs.writeFileSync(path.join(outDir, 'requeue.json'), JSON.stringify(requeue, null, 1) + '\n')
  fs.writeFileSync(path.join(outDir, 'forecast.json'), JSON.stringify(forecast, null, 1) + '\n')
  fs.writeFileSync(path.join(outDir, 'plan.json'), JSON.stringify({ ...planBody, plan_sha: planSha }, null, 1) + '\n')
  console.log(JSON.stringify({ plan: true, plan_sha: planSha, book_order_sha: orderSha, ranked_books: books.length, keys: Object.keys(keys).length, requeue: { segments: requeue.segments, requests: requeue.requests, by: requeue.by }, cumulative, not_by_1231: forecast.not_by_1231.length, books_with_left_now: allBooks.length, all_not_done_1231: notDoneAll.length, queued_left_1231: forecast.queued_left_1231_median }, null, 1))
  process.exit(0)
}
if (val('confirm-sha') !== planSha) { console.error(`계획 sha 가 다르다 — 지금 ${planSha}`); process.exit(2) }
const backup = val('backup')
if (!backup) throw new Error('--backup 필요')
const { acquireLock } = await imp('lock.mjs')
const lock = acquireLock({ file: path.join(queueDir, '.run.lock') })
if (!lock.ok) { console.error(`대기열 잠금 사용 중: ${JSON.stringify(lock.holder)}`); process.exit(3) }
try {
  const raw = fs.readFileSync(path.join(queueDir, 'queue.json'))
  if (sha(raw) !== planBody.queue_before_sha256) throw new Error('대기열이 계획 뒤 바뀌었다 — 다시 계획')
  fs.writeFileSync(backup, raw)
  const q = JSON.parse(raw)
  const at = new Date().toISOString()
  for (const r of requeueReqs) q.items.push({ ...r, state: 'queued', approved: true, tries: 0, added: at, round: 'play-open-books-r10', history: [{ at, event: 'requeue', why: '고침에서 또 실패해 같은 id 로 버려진 조각 다시 넣기(10차)' }] })
  const { writeJsonFile } = await imp('queue.mjs')
  writeJsonFile(path.join(queueDir, 'queue.json'), q)
  writeJsonFile(path.join(queueDir, 'book-order.json'), bookOrder)
  console.log(JSON.stringify({ written: true, requeue: requeueReqs.length, book_order: path.join(queueDir, 'book-order.json'), backup }))
} finally { lock.release() }
